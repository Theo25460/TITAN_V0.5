/* TITAN · La saisie d'une séance, à l'écran (HUMAN DESIGN III, lot L2 : SEA-03 à SEA-13, ACS-04).
   Deux mesures en grand, le ressenti, le reste sur demande. Ce fichier ne fait qu'afficher : la validation, l'enregistrement et le
   brouillon sont dans js/app/seance.js, les mesures de chaque sport dans js/core/sport-contracts.js.
   Une valeur grise est celle de la dernière fois : une suggestion, jamais une valeur enregistrée sans un geste. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const S_ = () => root.TitanSports;
  const t = (cle, valeurs) => texte(`saisie.${cle}`, valeurs);
  const rempli = (v) => v !== null && v !== undefined && v !== "" && v !== false;
  const virgule = (v) => (rempli(v) ? String(v).replace(".", ",") : "");

  /* ---------- Les mesures du sport ----------
     Ce que la forme de la saisie demande déjà n'est pas proposé une seconde fois. La même liste sert à l'enregistrement. */
  const DEJA_DEMANDEES = {
    distance: ["elevation", "avg_speed", "avg_pace", "distance"], swim: ["pool", "distance"], strength: ["sets", "reps", "top_load", "volume"],
    bodyweight: ["sets", "best_set", "reps"], climbing: ["attempts", "successful_routes", "routes", "grade_max", "max_done", "max_tried"], practice: [],
  };
  const accents = (mot) => root.TITAN_TEXTES.accents[mot] || String(mot);
  const nommer = (f) => root.TITAN_TEXTES.saisie.courts[f.id] || accents(f.label || f.id);
  /** Une mesure peut dépendre d'une autre : les arrêts ne concernent que le gardien. */
  function visible(f, extras) {
    const w = f.visibleWhen;
    if (!w?.field) return true;
    const v = extras?.[w.field];
    return w.equals !== undefined ? v === w.equals : Array.isArray(w.in) ? w.in.includes(v) : true;
  }
  /** Les mesures du contrat de ce sport, par priorité, celles que la saisie ne demande pas déjà. */
  function duContrat(sport, extras) {
    const brutes = (root.SPORTS_CONFIG?.[sport]?.extraFields || []).filter((f) => f?.id && ["number", "select", "checkbox", "text"].includes(f.type) && (!f.eliteOnly || rempli(extras?.[f.id])));
    const C = root.TitanSportContracts, ignorees = DEJA_DEMANDEES[S_().formOf(sport)] || [];
    return (C ? C.entryFields(sport, brutes, { values: extras, skip: [...new Set([...ignorees, ...C.structuredKeys(sport)])] }) : brutes.filter((f) => !ignorees.includes(f.id)))
      .sort((a, b) => (a.priority || 99) - (b.priority || 99));
  }
  const SANTE = "sante";
  const DES_PARTIES = ["run_km", "swim_m", "bike_km", "transitions_s"];
  /** Avant 15 ans déclarés, une donnée de santé vide ne se propose pas. Sans âge, une seule entrée le demande, puis rend les champs. */
  function selonAge(liste) {
    const droit = root.TitanAccordsCompte?.droitSante?.() || "oui";
    const vides = droit === "oui" ? [] : liste.filter((o) => root.TitanAccords.CHAMPS_SANTE.includes(o.id) && !rempli(o.valeur));
    if (!vides.length) return liste;
    return liste.flatMap((o) => (!vides.includes(o) ? [o] : o === vides[0] && droit === "age" ? [{ id: SANTE, type: "age", label: UI.texte("accords.sante.reglage") }] : []));
  }
  /** L'entrée « Données de santé » : l'âge, l'accord, puis la mesure à ouvrir. Null : rien à ouvrir. */
  async function ouvrirSante(lister) {
    if (!(await root.TitanAccordsCompte.demanderSante())) return null;
    return lister().find((o) => root.TitanAccords.CHAMPS_SANTE.includes(o.id) && !rempli(o.valeur))?.id || null;
  }
  /** Tout ce qu'on peut ajouter à la séance, dans l'ordre où on le propose : dénivelé, cœur, le reste du contrat, la note. */
  function optionnelles(sport, S, reference = null) {
    const forme = S_().formOf(sport), liste = [];
    const extras = S.extras || {}, avant = reference?.extras || {};
    if (forme === "distance" && (S_().hasElevation(sport) || rempli(S.elevation))) liste.push({ id: "elevation", k: "elevation", type: "number", label: t("denivele"), unit: "m", entier: true, valeur: S.elevation, gris: virgule(reference?.elevation) });
    if (forme === "climbing" && !S.parties) liste.push({ id: "attempts", k: "climbing.attempts", type: "number", label: t("essais"), entier: true, valeur: S.climbing?.attempts, gris: "" });
    // N2 : une épreuve détaillée sport par sport a déjà ces quatre mesures dans ses parties.
    const contrat = duContrat(sport, extras).filter((f) => visible(f, extras) && !(S.parties && DES_PARTIES.includes(f.id) && !rempli(extras[f.id])));
    const coeur = contrat.filter((f) => f.id === "avg_hr");
    for (const f of [...coeur, ...contrat.filter((x) => x.id !== "avg_hr")])
      liste.push({ id: f.id, k: `extras.${f.id}`, type: f.type, label: nommer(f), unit: f.unit || "", options: f.options, valeur: extras[f.id], gris: f.type === "number" || f.type === "text" ? virgule(avant[f.id]) : "", avant: avant[f.id] });
    liste.push({ id: "note", k: "note", type: "note", label: t("note"), valeur: S.note });
    return selonAge(liste);
  }
  /** Le résultat d'un match fait partie de la séance, comme la durée : il est ouvert d'office. */
  const DU_MATCH = ["match_result", "score_for", "score_against"];
  /** F6 : deux scores tapés choisissent le résultat, sans redessiner le champ tapé. Un choix de la personne reste (js/core/repere.js). */
  function suivreScore(sport, k, avant, extras, zone) {
    if (!/^extras\.(score_for|score_against|sets_won|sets_lost)$/.test(k) || !root.TitanRepere?.suivre) return;
    const donne = root.TitanRepere.suivre(sport, avant, extras);
    if (donne === (extras.match_result || "")) return;
    extras.match_result = donne;
    for (const b of zone?.querySelectorAll('[data-pick="extras.match_result"]') || []) { const oui = b.dataset.v === donne; b.classList.toggle("on", oui); b.setAttribute("aria-pressed", String(oui)); }
  }
  const deMatch = (liste) => liste.filter((o) => DU_MATCH.includes(o.id)).map((o) => o.id);
  const PLACES = 4;
  /** « Sauts », sans répéter l'unité à côté ; « Distance » en mètres, le nom que lui donne le résultat ; « Valeur » pour les autres. */
  const valeurDe = (unite) => (unite === "saut" ? [t("sauts"), ""] : [t(unite === "m" ? "distance" : "valeur"), unite]);
  /** Ouvertes : ajoutées, remplies, ou notées la dernière fois. Quatre places en tout ; ce qui n'y tient pas est derrière « Autre ». */
  function repartir(liste, ouverts = []) {
    const match = deMatch(liste);
    const ouverte = (o) => ouverts.includes(o.id) || rempli(o.valeur) || rempli(o.gris) || (o.type !== "note" && rempli(o.avant)) || match.includes(o.id);
    const ouvertes = liste.filter(ouverte), fermees = liste.filter((o) => !ouverte(o));
    const places = Math.max(1, PLACES - ouvertes.filter((o) => !match.includes(o.id)).length);
    if (fermees.length <= places) return { ouvertes, boutons: fermees, reste: [] };
    const note = fermees.find((o) => o.id === "note"), autres = fermees.filter((o) => o !== note);
    const boutons = places === 1 ? [] : [...autres.slice(0, places - (note ? 2 : 1)), ...(note ? [note] : [])];
    return { ouvertes, boutons, reste: fermees.filter((o) => !boutons.includes(o)) };
  }

  const groupe = (nom, corps) => `<div class="champ-choix" role="group" aria-label="${esc(nom)}"><span class="t-secondaire" aria-hidden="true">${ecrire(nom)}</span><div class="puces">${corps}</div></div>`;
  const choisir = (k, options, actif, dire = (o) => o) => options.map((o) => UI.filtre({ libelle: dire(o), actif: actif === o, attrs: { "data-pick": k, "data-v": o } })).join("");
  function mesure(o) {
    if (o.type === "note") return `<div class="champ-mesure large" data-mesure="note"><label class="t-secondaire" for="m-note">${ecrire(o.label)}</label><textarea id="m-note" class="note" data-k="note" rows="2" maxlength="2000">${esc(o.valeur)}</textarea></div>`;
    if (o.type === "select") return `<div class="large" data-mesure="${esc(o.id)}">${groupe(o.label, choisir(o.k, o.options || [], o.valeur, accents))}</div>`;
    if (o.type === "checkbox") return `<div class="large" data-mesure="${esc(o.id)}">${UI.interrupteur({ libelle: o.label, coche: Boolean(o.valeur), attrs: { "data-k": o.k } })}</div>`;
    return `<div data-mesure="${esc(o.id)}"${o.type === "text" ? ' class="large"' : ""}>${UI.champ({ id: `m-${o.id}`, taille: o.type === "text" ? "texte" : "moyen", libelle: o.label, valeur: o.valeur ?? "", gris: o.type === "number" ? "0" : "", unite: o.unit || "", clavier: o.type === "text" ? "text" : o.entier ? "numeric" : "decimal", attrs: { "data-k": o.k, maxlength: o.type === "text" ? 120 : null } })}</div>`;
  }
  function mesures(m) {
    const { ouvertes, boutons, reste } = repartir(m.optionnelles, m.S.ouverts);
    const bouton = (id, libelle) => `<button type="button" class="puce ajout" data-ajouter="${esc(id)}"${id ? "" : ' aria-haspopup="dialog"'}>${UI.icone("plus")}<span>${ecrire(libelle)}</span></button>`;
    return `${ouvertes.length ? `<div class="mesures">${ouvertes.map(mesure).join("")}</div>` : ""}
      ${boutons.length || reste.length || m.importer || m.autreSport ? `<div class="puces ajouts">${m.importer ? `<label class="puce ajout">${UI.icone("upload")}<span>${ecrire(t("ajouterFichier"))}</span><input type="file" class="hors-ecran" accept="${esc(root.TitanNouvelle?.FICHIERS || ".gpx,.tcx,.fit")}" data-gpx></label>` : ""}${boutons.map((o) => bouton(o.id, o.label)).join("")}${reste.length || m.autreSport ? bouton("", t("autre")) : ""}</div>` : ""}`;
  }

  /* ---------- La durée ---------- */
  /** F6 : une allure au rameur se joue à la seconde. Les secondes se voient alors dès le départ. */
  const precise = (sport) => { const oui = Boolean(root.TitanRepere?.secondes(sport)); return { secondes: oui, toujours: oui }; };
  /** prefixe : la durée d'une partie d'une séance combinée. toujours : les secondes se voient dès le départ (une transition). */
  function duree(m, { secondes = false, libelle = t("duree"), prefixe = "", toujours = false } = {}) {
    const S = m.S, r = m.reference || {};
    // Dès qu'un nombre est tapé, le gris des autres cases s'efface : « 1 h » en gris à côté de 45 min se lirait 1 h 45.
    const commencee = ["durH", "durM", "durS"].some((k) => rempli(S[k]));
    const partie = (k, nom, unite, cache = false) => `<label class="${k === "durS" ? "s" : "hm"}"${cache ? " hidden" : ""}><input class="t-chiffre" type="text" inputmode="numeric" maxlength="${k === "durH" ? 2 : 3}" autocomplete="off" enterkeyhint="next" data-k="${prefixe}${k}" value="${esc(S[k])}" placeholder="${esc(!commencee && rempli(r[k]) ? r[k] : "0")}" aria-label="${esc(nom)}"><span class="t-section" aria-hidden="true">${ecrire(unite)}</span></label>`;
    return `<div class="champ-mesure" role="group" aria-label="${esc(libelle)}"><span class="t-secondaire" aria-hidden="true">${ecrire(libelle)}</span><div class="champ duree">${partie("durH", t("heures"), "h")}${partie("durM", t("minutes"), "min")}${secondes ? partie("durS", t("secondes"), "s", !commencee && !toujours) : ""}</div></div>`;
  }

  /* ---------- Les exercices ---------- */
  const direSerie = (s, maintien) => (maintien ? (rempli(s.seconds) ? `${virgule(s.seconds)} s` : "") : rempli(s.reps) ? (Number(String(s.weight).replace(",", ".")) > 0 ? `${virgule(s.weight)} × ${s.reps}` : `${s.reps}`) : "");
  function exercice(e, i, m, corps) {
    const maintien = e.kind === "hold", avant = m.precedents?.[String(e.name || "").trim()] || [], vise = e.sets.some((s) => s.prevu);
    const nom = String(e.name || "").trim() || t("exercice");
    if (!e.ouvert && (m.S.exercises.length > 1 || m.plies)) {
      const redites = avant.map((s) => (maintien ? s.seconds : s.reps)).filter(rempli).join(", ");
      return `<div class="ex plie">${UI.rangee({ titre: nom, detail: redites ? t("derniere", { v: redites }) : "", complement: t("series", { n: e.sets.length }), action: true, chevron: false, attrs: { "data-act": "ouvrir-ex", "data-i": i, "aria-expanded": "false" } })}</div>`;
    }
    const enSerie = (p) => (p ? { weight: p.kg ?? "", reps: p.reps ?? "", seconds: p.s ?? "" } : null);
    const lignes = e.sets.map((s, j) => {
      // Une cible prend la place de la dernière fois, qui passe alors sous le nom de l'exercice.
      const passee = vise ? enSerie(s.prevu) : avant[j] || null, dit = passee ? direSerie(passee, maintien) : "", k = `exercises.${i}.sets.${j}`;
      return UI.serie({
        numero: j + 1, derniere: dit, copier: dit ? (vise ? texte("modeles.reprendrePrevu", { n: j + 1, v: dit }) : t("copier", { n: j + 1, v: dit })) : "", charge: virgule(s.weight), repetitions: (maintien ? s.seconds : s.reps) ?? "", faite: Boolean(s.faite),
        grises: { charge: virgule(passee?.weight), repetitions: String((maintien ? passee?.seconds : passee?.reps) ?? "") },
        noms: maintien ? { repetitions: `${t("secondes")}, ${texte("serie.numero")} ${j + 1}` } : {},
        champs: { charge: { "data-k": `${k}.weight` }, repetitions: { "data-k": `${k}.${maintien ? "seconds" : "reps"}` } }, attrs: { "data-i": i, "data-j": j },
      });
    });
    const dernieres = vise ? avant.map((s) => direSerie(s, maintien)).filter(Boolean).join(", ") : "", precisions = [e.remplace ? texte("modeles.alaplace", { nom: e.remplace }) : "", dernieres ? t("derniere", { v: dernieres }) : ""].filter(Boolean);
    return `<section class="ex" data-ex="${i}"><header>${m.S.parties ? `<h3 class="t-section">${ecrire(nom)}</h3>` : `<h2 class="t-section">${ecrire(nom)}</h2>`}${UI.boutonIcone({ icone: "more", nom: t("options", { nom }), attrs: { "data-act": "options-ex", "data-i": i, "aria-haspopup": "dialog" } })}</header>${precisions.map((x) => `<p class="t-secondaire">${ecrire(x)}</p>`).join("")}
      ${UI.series({ nom, tete: UI.serieTete({ ...(vise ? { derniere: texte("modeles.prevu") } : {}), ...(corps ? { charge: t("lestCourt") } : {}), ...(maintien ? { repetitions: t("secondesCourt") } : {}) }), lignes })}
      ${UI.bouton({ libelle: t("ajouterSerie"), genre: "second", icone: "plus", attrs: { "data-act": "add-set", "data-i": i } })}</section>`;
  }
  /** partie : les exercices d'une seule partie d'une séance combinée. */
  function exercices(m, corps, partie = null) {
    const liste = m.S.exercises || [], nomme = liste.some((e) => String(e.name || "").trim());
    return `<div class="exercices">${liste.map((e, i) => (partie === null || (e.partie || 0) === partie ? exercice(e, i, m, corps) : "")).join("")}</div>
      <div class="duo">${UI.bouton({ libelle: t(corps ? "ajouterMouvement" : "ajouterExercice"), genre: "second", icone: "plus", attrs: { "data-act": "add-ex", "data-partie": partie, "aria-haspopup": "dialog" } })}${m.routines && !nomme && !corps && partie === null ? UI.bouton({ libelle: t("routines"), genre: "second", attrs: { "data-act": "load-routine", "aria-haspopup": "dialog" } }) : ""}</div>`;
  }

  /* ---------- L'escalade ---------- */
  const lettres = (n, min) => ["a", "b", "c"].flatMap((l) => [`${n}${l}`, `${n}${l}+`]).map((c) => (min ? c : c.toUpperCase()));
  const ECHELLES = {
    "Fontainebleau bloc": ["3", "4", "4+", "5", "5+", ...[6, 7, 8].flatMap((n) => lettres(n, false)), "9A"],
    "Français voie": ["3", "4a", "4b", "4c", ...[5, 6, 7, 8, 9].flatMap((n) => lettres(n, true)).filter((c) => !/^9(b\+|c)/.test(c)), "9b+", "9c"],
    "V-scale bloc": ["VB", ...Array.from({ length: 18 }, (_, i) => `V${i}`)],
  };
  const COURANTES = { "Fontainebleau bloc": ["5", "6A", "6B"], "Français voie": ["5c", "6a", "6b"], "V-scale bloc": ["V1", "V2", "V3"] };
  const echelle = (systeme) => ECHELLES[systeme] || ECHELLES["Fontainebleau bloc"];
  const ordonner = (systeme, cotes) => [...new Set(cotes)].filter((c) => echelle(systeme).includes(c)).sort((a, b) => echelle(systeme).indexOf(a) - echelle(systeme).indexOf(b));
  /** Trois lignes pour commencer : celles de la dernière fois, sinon la meilleure et les deux d'en dessous, sinon les plus courantes. */
  function cotationsProposees(systeme, { grades = "", best = "" } = {}) {
    const lues = ordonner(systeme, String(grades || "").split(",").map((x) => x.split("×")[0].trim()));
    if (lues.length) return lues;
    const i = echelle(systeme).findIndex((c) => c.toLowerCase() === String(best || "").trim().toLowerCase());
    return i >= 0 ? echelle(systeme).slice(Math.max(0, i - 2), i + 1) : COURANTES[systeme] || COURANTES["Fontainebleau bloc"];
  }
  /** Ce que les compteurs veulent dire dans les champs qui existent déjà : le nombre de réussites et la meilleure cotation. */
  function bilanCotations(systeme, compte) {
    const faites = ordonner(systeme, Object.keys(compte || {}).filter((c) => Number(compte[c]) > 0));
    const total = faites.reduce((n, c) => n + Number(compte[c]), 0);
    return { successes: total ? String(total) : "", best: faites[faites.length - 1] || "", texte: faites.map((c) => `${c} ×${compte[c]}`).join(", ") };
  }
  /** Les réussites notées sans dire la cotation : elles comptent dans le total et ne s'effacent jamais en silence. */
  const sansCotation = (c, cotes) => Math.max(0, (Number(c?.successes) || 0) - (Number(bilanCotations(c?.system, cotes).successes) || 0));
  /** Un toucher sur − ou +. cote « sans » : une réussite sans cotation. */
  function compterCotation(c, cotes, cote, pas) {
    const avant = bilanCotations(c.system, cotes), libres = Math.max(0, sansCotation(c, cotes) + (cote === "sans" ? pas : 0));
    const apres = cote === "sans" ? { ...cotes } : { ...cotes, [cote]: Math.max(0, (Number(cotes?.[cote]) || 0) + pas) };
    const b = bilanCotations(c.system, apres), total = (Number(b.successes) || 0) + libres;
    // La meilleure cotation tapée sans compteur reste, sauf si une réussite comptée la dépasse.
    const tapee = c.best && c.best !== avant.best ? c.best : "", meilleures = ordonner(c.system, [tapee, b.best].filter(Boolean));
    return { cotes: apres, successes: total ? String(total) : "", best: meilleures[meilleures.length - 1] || tapee };
  }
  function escalade(m) {
    const c = m.S.climbing, libres = sansCotation(c, m.S.cotes), lignes = [...(m.cotations || []).map((l) => ({ ...l, nom: l.cote })), ...(libres ? [{ cote: "sans", nom: t("sansCotation"), n: libres }] : [])];
    const total = lignes.reduce((n, l) => n + (Number(l.n) || 0), 0);
    const pas = (l, d) => UI.boutonIcone({ icone: d < 0 ? "minus" : "plus", nom: t(d < 0 ? "moins" : "plus", { cote: l.nom }), attrs: { "data-cote": l.cote, "data-pas": d } });
    return `${UI.rangee({ titre: [c.location, String(c.system || "").replace(/ (bloc|voie)$/, "")].join(", "), detail: c.discipline === "Voie" ? [c.discipline, c.belay].filter(Boolean).join(", ") : "", action: true, attrs: { "data-act": "lieu", "aria-haspopup": "dialog", "aria-label": `${t("lieu")} : ${c.location}, ${c.system}` } })}
      <ul class="cotations">${lignes.map((l) => `<li><span class="${l.cote === "sans" ? "t-ligne" : "t-section"}">${ecrire(l.nom)}</span>${pas(l, -1)}<output class="t-chiffre-rangee" aria-live="polite">${ecrire(l.n)}</output>${pas(l, 1)}</li>`).join("")}</ul>
      <div class="cotations-pied"><button type="button" class="puce ajout" data-act="autre-cote" aria-haspopup="dialog">${UI.icone("plus")}<span>${ecrire(t("autreCotation"))}</span></button><span class="t-ligne" data-total>${ecrire(t("reussis", { n: total }))}</span></div>`;
  }

  const allure = (a) => (a ? `<span class="t-secondaire">${ecrire(a.nom)}</span>${UI.chiffre({ valeur: a.valeur, unite: a.unite })}` : "");

  /** Les mesures de la dernière fois, en une ligne au-dessus de champs vides, et un appui pour les reprendre. En gris dans les champs, on les
      croyait déjà enregistrées. La ligne s'efface dès qu'une mesure est écrite. */
  const PRINCIPALES = ["distance", "meters", "value", "durH", "durM", "durS"];
  function derniereFois(m) {
    const S = m.S, r = m.reference || {}, minutes = (Number(r.durH) || 0) * 60 + (Number(r.durM) || 0);
    if (S.prevu || S.replaces || S.gpx || PRINCIPALES.some((k) => rempli(S[k]))) return "";
    const forme = S_().formOf(S.sport), quantite = forme === "distance" ? [r.distance, "km"] : forme === "swim" ? [r.meters, "m"] : forme === "practice" && rempli(r.value) ? [r.value, valeurDe(S_().unitOf(S.sport))[1]] : ["", ""];
    const dit = [rempli(quantite[0]) ? `${virgule(quantite[0])} ${quantite[1]}`.trim() : "", minutes ? root.TitanFormat.duration(minutes) : ""].filter(Boolean).join(", ");
    return dit ? `<button type="button" class="puce ajout derniere-fois" data-act="derniere-fois" aria-label="${esc(t("reprendreDerniere", { mesures: dit }))}">${UI.icone("copy")}<span>${ecrire(t("derniereFois", { mesures: dit }))}</span></button>` : "";
  }

  /* ---------- Le corps, par forme de sport ---------- */
  function corps(m) {
    if (m.S.parties) return root.TitanSaisieStructure.parties(m);
    const S = m.S, forme = S_().formOf(S.sport), nu = { ...m, reference: null };
    const grand = (k, libelle, unite, clavier) => UI.champ({ id: `m-${k}`, libelle, valeur: virgule(S[k]), gris: "0", unite, taille: "grand", clavier, attrs: { "data-k": k, enterkeyhint: "next" } });
    // L'allure se lit à côté de la durée, dans la même rangée, et se calcule pendant qu'on tape.
    const temps = `<div class="temps">${duree(nu, { secondes: true })}<div class="allure" id="derived" aria-live="polite">${allure(m.allure)}</div></div>`;
    if (forme === "distance") return `<div class="principales">${derniereFois(m)}${grand("distance", t("distance"), "km")}${temps}</div>`;
    if (forme === "swim") return `<div class="principales">${derniereFois(m)}${grand("meters", t("distance"), "m", "numeric")}${temps}</div>${groupe(t("bassin"), choisir("pool", ["25", "50", "open"], S.pool, (o) => t({ 25: "bassin25", 50: "bassin50", open: "eauLibre" }[o])))}`;
    if (forme === "strength" || forme === "bodyweight") return `${exercices(m, forme === "bodyweight")}${derniereFois(m)}${duree(nu)}`;
    if (forme === "climbing") return `${derniereFois(m)}${duree(nu)}${escalade(m)}`;
    const unite = S_().unitOf(S.sport);
    return `<div class="principales">${derniereFois(m)}${["min", "h"].includes(unite) ? "" : grand("value", ...valeurDe(unite))}${duree(nu, precise(S.sport))}</div>`;
  }

  /** La date, puis une ligne par chose à savoir : l'heure n'est que supposée, la séance est trop ancienne pour l'XP. Le toucher ouvre la date et son fuseau. */
  function quand(m) {
    const lignes = [m.supposee, m.ancienne ? t("ancienne") : ""].filter(Boolean);
    return `<div class="quand">${UI.rangee({ visuel: `<span class="sp">${UI.icone("calendar")}</span>`, titre: m.quand, detail: lignes.join("\n"), action: true, attrs: { "data-act": "quand", "aria-haspopup": "dialog", "aria-label": [`${t("quand")} : ${m.quand}`, lignes.join(" ")].filter(Boolean).join(". ") } })}</div>`;
  }
  function fichier(f) {
    if (!f) return "";
    return `<section class="fichier" data-gpx-summary tabindex="-1" aria-label="${esc(t("fichier"))}">${f.trace ? `<div class="trace">${f.trace}</div>` : ""}
      ${UI.rangee({ visuel: `<span class="sp">${UI.icone("route")}</span>`, titre: f.titre || t("fichier"), detail: f.detail, action: true, attrs: { "data-act": "details-gpx", "aria-haspopup": "dialog" } })}${f.coupures ? `<p class="asc-small asc-muted" data-gpx-coupure>${esc(f.coupures)}</p>` : ""}
      ${f.garder ? UI.interrupteur({ libelle: t("garderTrace"), detail: t("garderTraceDetail"), coche: f.garder.coche, attrs: { "data-garder-trace": true } }) : ""}</section>`;
  }

  const enTete = (m) => `<header class="asc-page-head fille"><button type="button" class="coq-retour" data-act="back" aria-label="${esc(texte("commun.retour"))}">${UI.icone("chevronLeft")}</button><h1 tabindex="-1" data-form-title>${ecrire(m.titre || S_().label(m.S.sport))}</h1>${m.S.parties ? "" : UI.bouton({ libelle: t("changer"), genre: "texte", petit: true, attrs: { "data-act": "changer", "aria-haspopup": "dialog" } })}</header>`;
  const onglets = (m) => (m.modes ? UI.segments({ nom: t("modes"), actif: m.modes, vues: [{ id: "fait", libelle: t("fait") }, { id: "direct", libelle: t("direct") }] }) : "");

  /** Tout l'écran de saisie. m : ce que js/app/seance.js sait de la séance. */
  function formulaire(m) {
    const S = m.S;
    return `${enTete(m)}
      <form class="saisie" data-saisie novalidate autocomplete="off">
        ${onglets(m)}
        ${S.ensembleDit ? `<p class="t-secondaire" data-ensemble>${ecrire(S.ensembleDit)}</p>` : ""}
        ${m.correction ? UI.bandeau({ texte: m.correction, ton: "erreur", attrs: { "data-correction": true } }) : ""}
        ${m.reprise ? UI.bandeau({ texte: t("reprise", { quand: m.reprise }), action: t("recommencer"), attrs: { "data-resume": true } }) : ""}
        ${fichier(m.fichier)}
        ${quand(m)}
        ${corps(m)}${m.structure || m.S.prevu || m.S.efforts?.length ? root.TitanSaisieStructure?.suite(m) || "" : ""}
        ${UI.curseur({ id: "rpe", valeur: S.rpe, attrs: { "data-rpe": true } })}
        ${mesures(m)}
        ${m.garderModele ? UI.bouton({ libelle: texte("modeles.garder"), genre: "texte", petit: true, attrs: { "data-act": "garder-modele", "aria-haspopup": "dialog" } }) : ""}${m.garderRoutine ? UI.bouton({ libelle: t("garderRoutine"), genre: "texte", petit: true, attrs: { "data-act": "save-routine", "aria-haspopup": "dialog" } }) : ""}
        <div class="saisie-pied"><div data-repos>${m.repos || ""}</div><p id="seance-status" class="t-secondaire" role="status"></p>${UI.bouton({ libelle: t("enregistrer"), seance: true, envoi: true, attrs: { "data-act": "save" } })}</div>
      </form>`;
  }

  /** Après une séance en direct : le temps en grand, ce que l'appareil n'a pas mesuré, le ressenti. Tout le reste est déjà rempli. */
  function terminer(m) {
    const S = m.S, d = (cle, valeurs) => texte(`direct.terminer.${cle}`, valeurs), forme = S_().formOf(S.sport), unite = S_().unitOf(S.sport);
    const minutes = (Number(S.durH) || 0) * 60 + (Number(S.durM) || 0);
    const avant = m.reference || {};
    // La valeur de la dernière fois est proposée, jamais remplie d'office : avec un autre temps, elle donnerait un faux record.
    const grand = (k, libelle, u, clavier) => `<div>${UI.champ({ id: `m-${k}`, libelle, valeur: virgule(S[k]), gris: virgule(avant[k]) || "0", unite: u, taille: "grand", clavier, attrs: { "data-k": k, enterkeyhint: "next" } })}${rempli(avant[k]) && !rempli(S[k]) ? `<button type="button" class="puce ajout comme-avant" data-act="comme-avant" data-champ="${k}" data-v="${esc(virgule(avant[k]))}">${UI.icone("copy")}<span>${ecrire(d("avant", { v: `${virgule(avant[k])} ${u}` }))}</span></button>` : ""}</div>`;
    const mesure_ = forme === "distance" ? grand("distance", t("distance"), "km") : forme === "swim" ? grand("meters", t("distance"), "m", "numeric") : forme === "practice" && !["min", "h"].includes(unite) ? grand("value", ...valeurDe(unite)) : "";
    const corps_ = forme === "strength" || forme === "bodyweight" ? exercices({ ...m, plies: true }, forme === "bodyweight") : forme === "climbing" ? escalade(m) : mesure_;
    return `<form class="saisie terminer" data-saisie novalidate autocomplete="off">
      ${S.dureeOuverte ? duree(m) : `<div class="temps-fait"><div>${UI.chiffre({ valeur: minutes < 60 ? minutes : root.TitanFormat.duration(minutes), unite: minutes < 60 ? "min" : "", taille: "grand" })}<span class="t-secondaire">${ecrire(t("duree"))}</span></div>${UI.boutonIcone({ icone: "edit", nom: d("modifier"), attrs: { "data-act": "corriger-duree" } })}</div>`}
      ${corps_}
      ${UI.curseur({ id: "rpe-fin", valeur: S.rpe, attrs: { "data-rpe": true } })}
      ${mesures({ ...m, importer: false })}
      <div class="terminer-pied"><p id="seance-status" class="t-secondaire" role="status"></p>${UI.bouton({ libelle: t("enregistrer"), seance: true, envoi: true, attrs: { "data-act": "save" } })}
        <div class="duo">${UI.bouton({ libelle: texte("direct.reprendre"), genre: "second", attrs: { "data-act": "reprendre-direct" } })}${UI.bouton({ libelle: d("abandonner"), genre: "texte", attrs: { "data-act": "abandonner-direct" } })}</div></div>
    </form>`;
  }

  const api = { PRINCIPALES, SANTE, ouvrirSante, selonAge, optionnelles, suivreScore, visible, duContrat, repartir, mesure, mesures, duree, precise, exercices, allure, enTete, onglets, formulaire, terminer, groupe, choisir, virgule, echelle, cotationsProposees, bilanCotations, sansCotation, compterCotation, ECHELLES };
  root.TitanSaisie = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
