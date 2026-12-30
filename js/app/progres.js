/* TITAN · Ce que les trois vues de Progrès partagent sur le site : le sport et la période choisis, la phrase de chaque courbe, les
   courbes. Les nombres viennent de js/core/reponses.js, les mots de js/textes/fr.js. Aucune donnée n'est lue ni changée ici. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const F = () => root.TitanFormat;
  const S = () => root.TitanSports;
  const R = () => root.TitanReponses;
  const T = (cle, v) => texte(`progres.${cle}`, v);
  const DEPART = { sport: null, periode: "3m" };
  const cleFiltre = (compte) => `titan_progres_v1:${compte || "appareil"}`;

  /* ---------- Le filtre, gardé d'une vue à l'autre et au retour ---------- */
  const valide = (f) => ({
    sport: typeof f?.sport === "string" && root.SPORTS_CONFIG?.[f.sport] ? f.sport : null,
    periode: R().PERIODES.includes(f?.periode) ? f.periode : DEPART.periode,
  });
  /** @param {string} compte @param {string} [adresse] une adresse comme /stats?sport=running&periode=tout passe avant ce qui est gardé */
  function lireFiltre(compte, adresse = "") {
    let garde = {};
    try { garde = JSON.parse(root.localStorage.getItem(cleFiltre(compte)) || "{}") || {}; } catch { /* illisible : le départ */ }
    const q = new URLSearchParams(adresse), demande = {};
    if (q.has("sport")) demande.sport = q.get("sport");
    if (q.has("periode")) demande.periode = q.get("periode");
    return valide({ ...garde, ...demande });
  }
  function garderFiltre(compte, choix) {
    const f = valide({ ...lireFiltre(compte), ...choix });
    try { root.localStorage.setItem(cleFiltre(compte), JSON.stringify(f)); } catch { /* sans stockage, le choix vaut pour cette page */ }
    return f;
  }

  /* ---------- Écrire une valeur ---------- */
  const minSec = (min) => { const s = Math.round(min * 60); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  const VALEUR = {
    km: (v) => `${F().number(v, 1)} km`,
    m: (v) => `${F().number(v)} m`,
    min: (v) => (v > 0 ? F().duration(v) : "0 min"),
    kg: (v) => F().weight(v),
    reps: (v) => `${F().number(v)} reps`,
    "min/km": (v) => `${minSec(v)} /km`,
    "min/100 m": (v) => `${minSec(v)} /100 m`,
    "km/h": (v) => `${F().number(v, 1)} km/h`,
    sur10: (v) => texte("ressenti.valeur", { n: F().number(v), nom: UI.ressenti(v) }),
    seances: (v) => T("seances", { n: v }),
    series: (v) => T("series", { n: v }),
    charge: (v) => T("charge10", { n: F().number(v) }),
    "min/500 m": (v) => `${minSec(v)} /500 m`,
    ...Object.fromEntries(["coups", "lancers", "points", "cibles", "sauts", "%", "W", "m/min", "s", "chrono", "metres"].map((u) => [u, (v) => F().recordValue(u, v)])),
  };
  const valeur = (mesure, v) => (VALEUR[mesure] || ((x) => F().number(x)))(v);
  /** « 18 km, contre 13 » : l'unité ne se répète pas. Une durée garde les siennes. */
  const sansRepeter = (avant, recent) => { const u = (/ (km|m|kg|t|reps|\/km|\/100 m|\/500 m|km\/h|coups|lancers|points|cibles|sauts|%|W|m\/min)$/.exec(recent) || /^\d+(?:,\d+)?( s)$/.exec(recent)?.slice(1))?.[0]; return u && avant.endsWith(u) ? avant.slice(0, -u.length) : avant; };
  const minuscule = (nom) => (/^[A-ZÀ-Ý]{2}/.test(nom) ? nom : nom.charAt(0).toLocaleLowerCase("fr-FR") + nom.slice(1));
  /** « de course à pied », « d’escalade ». */
  /** Une voyelle ou un h muet. Le y de yoga et le h de handball ne s'élident pas ; un seul sport a un h muet. */
  const de = (nom) => (/^(?:[aeiouâéèêîôûœ]|halt)/i.test(nom) ? `d’${minuscule(nom)}` : `de ${minuscule(nom)}`);

  /** « Course », « Muscu » : le nom court des grands chiffres et des étiquettes. Deux sports au même nom court gardent leur nom entier. */
  const nomCourt = (id) => root.TITAN_TEXTES.nouvelle.courts[id] || S().label(id);
  const nommer = (lignes) => { const noms = lignes.map((l) => nomCourt(l.sport)); return lignes.map((l, k) => ({ ...l, nom: noms.indexOf(noms[k]) === noms.lastIndexOf(noms[k]) ? noms[k] : l.nom })); };

  /* ---------- La phrase d'une courbe ---------- */
  const VERBES = { running: "cours", trail: "cours", cycling: "roules", walking: "marches", hiking: "marches" };
  function verbe(r, f) {
    if (r.mesure === "kg") return T("verbes.souleves");
    if (r.id !== "volume") return T("verbes.bouges");
    return T(`verbes.${VERBES[f.sport] || (f.forme === "swim" ? "nages" : f.famille === "endurance" && S().profileOf(f.sport) === "cycling" ? "roules" : "bouges")}`);
  }
  const comparer = (t, ecrit) => { const recent = ecrit(t.recent, t.recentTexte); return { recent, avant: sansRepeter(ecrit(t.avant, t.avantTexte), recent) }; };

  /** Deux nombres qui s'écrivent pareil ne sont ni une hausse ni une baisse. */
  const sensDit = (t, ecrit) => (ecrit(t.recent, t.recentTexte) === ecrit(t.avant, t.avantTexte) ? "pareil" : t.sens);
  /** Une moyenne attend une première semaine (ou un mois, ou une année) entière. D'ici là, le total de celle en cours. */
  const moyenneOuTotal = (r, pas) => (r.moyenne === null ? T(`enCours.${pas}`, { valeur: valeur(r.mesure, r.valeurs.at(-1)) }) : T("moyenne", { valeur: valeur(r.mesure, r.moyenne), par: T(`par.${pas}`) }));

  /* ---------- F6 : le repère du sport ---------- */
  const accents = (mot) => root.TITAN_TEXTES.accents[mot] || String(mot);
  const REPERE = root.TITAN_TEXTES.progres?.repere;
  /** Les champs qui manquent, sous le nom qu'ils ont dans le formulaire. */
  const nommerChamps = (ids, sport) => ids.map((id) => REPERE.champs[`${id}_${sport}`] || REPERE.champs[id] || minuscule(accents((root.SPORTS_CONFIG?.[sport]?.extraFields || []).find((f) => f?.id === id)?.label || id))).join(", ");
  /** Choisis dans une liste : ils continuent la phrase. Un circuit ou une échelle de cotation garde sa majuscule. */
  const A_CHOIX = new Set(["bow", "position", "jump_type", "throw_type", "focus", "event", "phase", "location", "climbing_discipline"]);
  /** « 18 trous », « 8 à 8,4 km », « arc nu ». */
  function direCondition({ champ, valeur: v, de: bas, a: haut }) {
    const n = v ?? haut, ecrit = v !== undefined ? (typeof v === "number" || /^\d+([.,]\d+)?$/.test(String(v)) ? F().number(Number(String(v).replace(",", ".")), 2) : A_CHOIX.has(champ) ? minuscule(accents(v)) : accents(String(v).trim())) : F().number(bas, 1) === F().number(haut, 1) ? F().number(haut, 1) : T("repere.plage", { de: F().number(bas, 1), a: F().number(haut, 1) });
    return REPERE.conditions[champ] ? T(`repere.conditions.${champ}`, { n: Number(n), v: ecrit }) : ecrit;
  }
  /** Ce que mesure la réponse, et dans quelles conditions : « Coups, 18 trous. » */
  function mesureDuRepere(x) {
    const nom = T(`repere.mesures.${x.mesure}`), tete = x.nom ? T("repere.avecNom", { nom: x.nom, mesure: minuscule(nom) }) : nom;
    return `${[tete, ...x.conditions.map(direCondition)].join(", ")}.`;
  }
  /** « Ton meilleur score sur 18 trous. » : un record propre au sport, en une phrase. Une cible est à 18 m, une course est sur 100 m. */
  function direRecord(r) {
    const { sur, records } = REPERE, place = (c) => { const cle = c.champ === "distance_m" && r.unite !== "chrono" ? "cible" : c.champ; return sur[cle] ? T(`repere.sur.${cle}`, { v: F().number(Number(c.valeur)) }) : ""; };
    const ou = r.conditions.map(place).filter(Boolean), autres = r.conditions.filter((c) => !place(c)).map(direCondition);
    return `${[[records[r.mesure] || r.nom, ...ou].join(" "), ...autres].join(", ")}.`;
  }
  const compteDe = (c) => ["gagne", "nul", "perdu"].filter((g) => c[g]).map((g) => T(`repere.matchs.${g}`, { n: c[g] })).join(", ");
  /** La réponse de js/core/repere.js en mots : { titre, detail }. null : rien à dire. */
  function direRepere(x, sport = null) {
    if (!x || x.etat === "absent") return null;
    if (x.etat === "sans") return REPERE.sans[x.raison] ? { titre: T("repere.sans.titre"), detail: T(`repere.sans.${x.raison}`) } : null;
    const prudence = (x.prudence || []).map((p) => T(`repere.prudence.${p}`)), detail = (...xs) => xs.filter(Boolean).join(" ");
    if (x.manque?.champs.length && !(x.derniers || []).length && !x.n) return { titre: T("repere.comparer"), detail: T("repere.noter", { champs: nommerChamps(x.manque.champs, sport) }) };
    if (x.mesure === "matchs") {
      const n = x.derniers.length;
      // Moins de victoires : les deux comptes, l'un sous l'autre, sans verdict.
      if (x.etat === "manque" || x.etat === "baisse") return { titre: T("repere.matchs.manque", { n, compte: compteDe(x.compte) }), detail: x.manque ? T("repere.matchs.encore", { n: x.manque.n }) : detail(T("repere.matchs.avant", { n: x.avant.gagne + x.avant.nul + x.avant.perdu, compte: compteDe(x.avant) }), ...prudence) };
      return { titre: T(`repere.matchs.${x.etat}`, { recent: T("repere.matchs.gagne", { n: x.compte.gagne }), avant: x.avant.gagne, sur: n }), detail: detail(...prudence) };
    }
    if (x.etat === "manque") return { titre: T("repere.encore", { n: x.manque.n }), detail: detail(x.conditions.length || x.nom ? mesureDuRepere(x) : `${T(`repere.mesures.${x.mesure}`)}.`, x.n ? T("repere.deja", { n: x.n }) : "", x.manque.champs.length ? T("repere.noter", { champs: nommerChamps(x.manque.champs, sport) }) : "") };
    const recent = x.recentTexte || valeur(x.unite, x.recent), avant = x.avantTexte || valeur(x.unite, x.avant);
    return { titre: T(`repere.${recent === avant ? "stable" : x.etat}`, { recent, avant: sansRepeter(avant, recent) }), detail: detail(mesureDuRepere(x), T("repere.seances", { k: x.k }), ...prudence) };
  }

  /** « 12 », ou « les 26 dernières » quand la période est plus longue que ce que la grille montre. */
  const surCombien = (r, l) => (r.dernieres ? T("dernieres", { n: l.sur }) : l.sur);
  /** @returns {{ titre: string, detail: string }} la réponse, et la mesure dont elle parle */
  function phrase(r, f) {
    if (r.id === "repere") return direRepere(r.repere, f.sport);
    const ecrit = (v, t) => t || valeur(r.mesure, v), par = T(`par.${f.pas}`);
    if (r.forme === "barres") {
      if (r.tendance) return { titre: T(sensDit(r.tendance, ecrit), { verbe: verbe(r, f), par, ...comparer(r.tendance, ecrit) }), detail: "" };
      return { titre: moyenneOuTotal(r, f.pas), detail: "" };
    }
    if (r.id === "regularite") return { titre: T("regularite", { actives: r.actives, unites: T(`unites.${r.pas}`, { n: r.actives }).replace(/^\d+ /, ""), sur: r.sur }), detail: "" };
    if (r.id === "temps") return { titre: T("tempsParSport", { nom: nommer(r.parts)[0].nom, part: Math.round((r.parts[0].minutes / r.total) * 100) }), detail: "" };
    if (r.id === "programme") {
      const lignes = nommer(r.lignes), l = !f.sport ? lignes.reduce((a, b) => (b.actives > a.actives ? b : a)) : r.autre ? lignes.find((x) => x.sport === r.autre.sport) || r.autre : lignes[0];
      return { titre: T(!f.sport ? "programmeTous" : r.autre ? "programmeAussi" : "programmeSeul", { nom: l.nom, semaines: T("unites.semaine", { n: l.actives }), sur: surCombien(r, l) }) };
    }
    const dernier = ecrit(r.valeurs.at(-1), r.textes.at(-1));
    if (r.id === "ressenti") return { titre: T("ressenti", { valeur: valeur("sur10", root.TitanQuestions.median(r.valeurs)) }), detail: "" };
    const sens = r.tendance ? sensDit(r.tendance, ecrit) : "seule", dit = r.tendance ? comparer(r.tendance, ecrit) : { recent: dernier };
    if (r.id === "allure") {
      const nage = r.mesure === "min/100 m", unite = nage ? "m" : "km", genre = r.mesure === "km/h" ? "Vitesse" : "Allure", du = Math.round(r.de), au = Math.round(r.a);
      return { titre: T(`${genre.toLowerCase()}.${sens}`, dit), detail: T(`detail${genre}.${du === au ? "egale" : "entre"}`, { de: du, a: au, unite }) };
    }
    if (r.id === "cotation") return { titre: T(`cotation.${sens}`, dit), detail: "" };
    return { titre: T(`charge.${sens}`, { nom: r.nom, ...dit }), detail: T(r.mesure === "kg" ? "detailCharge" : "detailRepetitions") };
  }

  /* ---------- Les repères sous une courbe ---------- */
  const premier = (dit) => dit.replace(/^1(?=\s)/, "1er");
  const jourMois = (d) => premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" }));
  const moisCourt = (d, annee) => d.toLocaleDateString("fr-FR", { month: "short", ...(annee ? { year: "numeric" } : {}) });
  const troisAuPlus = (xs) => (xs.length <= 3 ? xs : [xs[0], xs[Math.floor((xs.length - 1) / 2)], xs.at(-1)]);
  /** Deux noms trop proches s'écriraient l'un sur l'autre : le dernier passe d'abord, le mois presque fini laisse sa place. */
  const espacer = (xs, n) => xs.reduceRight((gardes, x) => (!gardes.length || gardes[0].index - x.index >= (n - 1) / 5 ? [x, ...gardes] : gardes), []);
  const reperesSemaines = (debuts) => (debuts.length <= 6
    ? [0, debuts.length - 1].map((index) => ({ index, texte: jourMois(debuts[index]) }))
    : troisAuPlus(espacer(debuts.flatMap((d, index) => (index && debuts[index - 1].getMonth() === d.getMonth() ? [] : [{ index, texte: moisCourt(d) }])), debuts.length)));
  /** Trois au plus : des jours, des mois ou des années selon la période. */
  function reperes(f) {
    const debuts = f.tranches.map((t) => t.debut);
    if (f.pas === "semaine") return reperesSemaines(debuts);
    const long = debuts.length > 12;
    return troisAuPlus(debuts.map((d, index) => ({ index, texte: f.pas === "annee" ? String(d.getFullYear()) : moisCourt(d, long) })));
  }
  /** Sous une ligne, dont les points ne sont pas réguliers : des jours, puis des mois, puis des mois et leur année. */
  function reperesDates(dates) {
    const jours = dates.length ? (dates.at(-1).getTime() - dates[0].getTime()) / 86400000 : 0;
    if (jours > 300) return troisAuPlus(dates.map((d, index) => ({ index, texte: moisCourt(d, true) })));
    const mois = espacer(dates.flatMap((d, index) => (index && dates[index - 1].getMonth() === d.getMonth() ? [] : [{ index, texte: moisCourt(d) }])), dates.length);
    return mois.length > 2 ? troisAuPlus(mois) : [0, dates.length - 1].filter((i, k, tous) => tous.indexOf(i) === k).map((index) => ({ index, texte: jourMois(dates[index]) }));
  }
  const libelle = (d, pas) => (pas === "semaine" ? T("semaineDu", { jour: jourMois(d) }) : pas === "mois" ? d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : String(d.getFullYear()));
  const libelles = (f) => f.tranches.map((t) => libelle(t.debut, f.pas));

  /* ---------- Les courbes ---------- */
  const ecrisLigne = (r) => (v) => { const k = r.valeurs.indexOf(v); return r.textes[k] || (r.mesure === "sur10" ? F().number(v, 1) : valeur(r.mesure, v)); };
  const libelleDate = (d, par) => (par === "seance" ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : libelle(d, par));
  const jourDe = (cle) => new Date(`${cle}T12:00:00`);
  /** Un temps se dessine en heures : l'échelle dit « 3 », pas « 180 ». Sous une heure, elle reste en minutes. Chaque barre garde son écriture entière. */
  const diviseur = (minutes) => (Math.max(0, ...minutes) < 60 ? 1 : 60);
  const enHeures = (minutes) => { const par = diviseur(minutes); return { valeurs: minutes.map((v) => v / par), format: (v) => valeur("min", Math.round(v * par * 10) / 10) }; };
  function dessin(r, f, { tableau: avecTableau = true } = {}) {
    const { titre, detail } = phrase(r, f), commun = { phrase: titre, detail, reperes: reperes(f), libelles: libelles(f), famille: f.famille || "", tableau: avecTableau };
    if (r.forme === "mot") return `<div class="gr"><h2 class="t-section">${ecrire(titre)}</h2><p class="t-secondaire">${ecrire(detail)}</p></div>`;
    if (r.forme === "bilan") {
      const dit = (g, k) => `${libelleDate(r.dates[k], "seance")}, ${T(`repere.resultats.${g}`)}`, n = r.resultats.length;
      return UI.bilan({ phrase: titre, detail, sens: n > 1 ? T("repere.dernierMatch") : "", famille: f.famille || "", resultats: r.resultats.map((g, k) => ({ genre: g, lettre: T(`repere.lettres.${g}`), dit: k === n - 1 && n > 1 ? T("repere.dernier", { dit: dit(g, k) }) : dit(g, k) })) });
    }
    if (r.forme === "barres") return UI.barres({ ...commun, moyenne: r.mesure === "min" && r.moyenne ? r.moyenne / diviseur(r.valeurs) : r.moyenne, ...(r.mesure === "min" ? enHeures(r.valeurs) : { valeurs: r.valeurs, format: (v) => valeur(r.mesure, v) }) });
    if (r.forme === "crete") {
      // La moyenne des périodes finies : la semaine en cours ne la tire pas vers le bas.
      const finies = r.valeurs.slice(0, -1).slice(r.valeurs.findIndex((v) => v > 0)), moyenne = finies.length > 1 ? Math.round(finies.reduce((a, b) => a + b, 0) / finies.length) : 0;
      return UI.crete({ ...commun, nom: titre, minutes: r.valeurs, format: (v) => valeur("min", v), moyenne, detail: moyenne ? T("moyenneCourte", { valeur: valeur("min", moyenne) }) : detail });
    }
    if (r.forme === "parts") return UI.parts({ phrase: titre, detail, tableau: avecTableau, lignes: nommer(r.parts.slice(0, 4)).map((p) => ({ nom: p.nom, famille: p.famille, icone: S().iconOf(p.sport), valeur: p.minutes, texte: valeur("min", p.minutes) })) });
    if (r.forme === "programme") {
      const debuts = r.debuts.map(jourDe);
      // Deux sports voisins (la musculation en salle et à la maison) ont presque le même signe : leurs noms restent.
      const signes = r.lignes.map((l) => S().iconOf(l.sport)), distincts = [signes, r.lignes.map((l) => nomCourt(l.sport))].every((x) => new Set(x).size === x.length);
      return UI.programme({ phrase: titre, detail, tableau: avecTableau, lignes: nommer(r.lignes).map((l, k) => ({ ...l, icone: distincts ? signes[k] : "", dit: `${l.nom}, ${T("unites.semaine", { n: l.actives })} sur ${surCombien(r, l)}` })), reperes: reperesSemaines(debuts), libelles: debuts.map((d) => libelle(d, "semaine")) });
    }
    const dates = r.dates;
    return UI.ligne({ ...commun, reperes: reperesDates(dates), libelles: dates.map((d) => libelleDate(d, r.par)), valeurs: r.valeurs, inverse: r.inverse, sens: r.inverse && r.id === "repere" ? T("repere.plusHaut") : "", format: ecrisLigne(r), court: (v) => ecrisLigne(r)(v).replace(/ (\/km|\/100 m|\/500 m|km\/h|coups|lancers|points|cibles|sauts|W|m\/min)$/, "") });
  }
  /** Chaque réponse et le bouton qui ouvre ses valeurs (ACS-02). */
  const reponse = (r, f, options) => `<section class="reponse" data-reponse-id="${esc(r.id)}"${r.forme === "mot" ? " data-mot" : ""}>${dessin(r, f, options)}${r.forme === "mot" ? "" : UI.boutonIcone({ icone: "chevron", nom: T("valeurs", { phrase: phrase(r, f).titre }), attrs: { "data-valeurs": r.id } })}</section>`;
  const courbes = (f, options) => f.reponses.map((r) => reponse(r, f, options)).join("");

  const lignesValeurs = (titre, rangs, colonne = T("periode")) => `<table class="valeurs"><caption class="hors-ecran">${ecrire(titre)}</caption><thead class="hors-ecran"><tr><th scope="col">${ecrire(colonne)}</th><th scope="col">${ecrire(texte("commun.valeur"))}</th></tr></thead><tbody>${rangs.map(([a, b]) => `<tr><th scope="row">${ecrire(a)}</th><td class="n">${ecrire(b)}</td></tr>`).join("")}</tbody></table>`;
  /** Les valeurs d'une courbe, la plus récente en haut. */
  function tableau(r, f) {
    const { titre } = phrase(r, f), colonne = r.forme === "parts" || r.forme === "programme" ? texte("commun.sport") : T("periode");
    let rangs;
    if (r.forme === "parts") rangs = r.parts.map((p) => [p.nom, valeur("min", p.minutes)]);
    else if (r.forme === "programme") rangs = r.lignes.map((l) => [l.nom, `${T("unites.semaine", { n: l.actives })} sur ${surCombien(r, l)}`]);
    else if (r.forme === "bilan") rangs = r.dates.map((d, k) => [libelleDate(d, "seance"), T(`repere.resultats.${r.resultats[k]}`)]).reverse();
    else if (r.forme === "ligne") { const ecrit = ecrisLigne(r); rangs = r.dates.map((d, k) => [libelleDate(d, r.par), ecrit(r.valeurs[k])]).reverse(); }
    else { const noms = libelles(f), mesureDe = r.forme === "crete" ? "min" : r.mesure; rangs = noms.map((nom, k) => [nom, r.valeurs[k] > 0 ? valeur(mesureDe, r.valeurs[k]) : T("rien")]).reverse(); }
    return lignesValeurs(titre, rangs, colonne);
  }

  /* ---------- Les totaux : quatre chiffres, au choix ---------- */
  const TOTAUX = {
    seances: (t) => [t.seances, F().number(t.seances)],
    temps: (t) => [t.minutes, valeur("min", t.minutes)],
    jours: (t) => [t.jours, F().number(t.jours)],
    distance: (t) => [t.km + t.metres / 1000, valeur("km", t.km + t.metres / 1000)],
    denivele: (t) => [t.denivele, valeur("m", t.denivele)],
    longue: (t) => [t.plusLongue, valeur("km", t.plusLongue)],
    souleve: (t) => [t.volume, valeur("kg", t.volume)],
    series: (t) => [t.series, F().number(t.series)],
    sports: (t) => [t.sports, F().number(t.sports)],
  };
  const DE_BASE = ["seances", "temps", "distance", "souleve", "series", "jours", "sports"];
  const cleTotaux = (compte) => `titan_progres_totaux_v1:${compte || "appareil"}`;
  const ANCIENS = { sessions: "seances", time: "temps", weeks: "jours" };
  const lire = (cle) => { try { return JSON.parse(root.localStorage.getItem(cle) || "null"); } catch { return null; } };
  const totauxValides = (xs) => { const bons = Array.isArray(xs) ? [...new Set(xs)].filter((x) => Object.hasOwn(TOTAUX, x)).slice(0, 4) : []; return bons.length ? bons : null; };
  /** Le choix gardé, sinon les « trois indicateurs » que la personne avait choisis dans son Profil, sinon rien. */
  const lireTotaux = (compte) => totauxValides(lire(cleTotaux(compte))) || totauxValides((lire(`titan_profile_metrics_v13_${compte}`) || []).map?.((x) => ANCIENS[x]));
  const garderTotaux = (compte, xs) => { try { root.localStorage.setItem(cleTotaux(compte), JSON.stringify(totauxValides(xs) || [])); } catch { /* sans stockage, le choix vaut pour cette page */ } };
  /** Sans choix : les quatre premiers qui ont une valeur. Un zéro n'apparaît que si la personne l'a demandé. */
  const totauxChoisis = (f, choix) => (choix?.length ? choix : DE_BASE.filter((id) => (id !== "sports" || !f.sport) && TOTAUX[id](f.totaux)[0] > 0).slice(0, 4));
  /** Des chiffres côte à côte, chacun avec son nom dessous : [identifiant ou rien, nom, valeur écrite], et parfois ce qu'il était avant. */
  const chiffres = (liste) => `<dl class="totaux">${liste.map(([id, nom, ecrit, avant]) => { const [, n, unite] = /^(.*\d)(?: (\D+))?$/.exec(ecrit) || [null, ecrit, ""]; return `<div${id ? ` data-total="${esc(id)}"` : ""}><dd>${UI.chiffre({ valeur: n, unite: unite || "", taille: "rangee" })}</dd><dt class="t-secondaire">${ecrire(nom)}</dt>${avant ? `<dd class="t-secondaire">${ecrire(T("avantValeur", { valeur: avant }))}</dd>` : ""}</div>`; }).join("")}</dl>`;
  /** avant : les mêmes totaux sur la période d'avant (ABO-04). Chacun dit alors ce qu'il était. */
  const totaux = (f, ids, avant = null) => chiffres(ids.map((id) => { const [n, ecrit] = TOTAUX[id](f.totaux); return [id, T(`total.${id}`, { n }), ecrit, avant ? sansRepeter(TOTAUX[id](avant)[1], ecrit) : ""]; }));

  /** Tous les sports, puis ceux de la personne, du plus pratiqué au moins pratiqué. */
  const optionsSport = (logs) => [{ id: "", libelle: T("tousSports"), visuel: UI.sport({ icone: "layers" }) }, ...R().sports(logs).map((s) => ({ id: s.sport, libelle: s.nom, visuel: UI.sport({ icone: S().iconOf(s.sport), famille: s.famille }) }))];

  /* ---------- Les autres mesures ---------- */
  const adresseMesure = (id) => `/stats?mesure=${id}`;
  /** Une ligne par mesure qui a une valeur sur la période. plus : des lignes déjà prêtes (les pas, l'analyse par discipline). */
  function autresMesures(logs, { sport, periode, now, plus = [] }) {
    const ids = R().mesures(logs, { sport, periode, now });
    const ligne = (id, chiffre, icone) => UI.rangee({ visuel: icone ? UI.sport({ icone }) : "", titre: T(`mesure.${id}`), complement: chiffre, href: adresseMesure(id), chevron: true, attrs: { "data-mesure": id } });
    // F38 : avec TITAN+, les totaux d'à côté laissent la semaine en cours ; ici elle compte, et c'est écrit.
    const { pas, tranches } = R().mesure(logs, "seances", { sport, periode, now });
    const compte = periode === "tout" ? T("periodes.tout") : T(`compteAvec.${pas}`, { n: tranches.length });
    return [`<p class="t-secondaire" data-compte>${compte}</p>`, ...ids.map((id) => { const m = R().mesure(logs, id, { sport, periode, now }); return ligne(id, valeur(m.mesure, m.valeurs.reduce((a, b) => a + b, 0)), ""); }), ...plus.map((p) => ligne(p.id, p.valeur || "", ""))].join("");
  }

  /* ---------- Une marque : son nom, sa valeur, son gain, et depuis quand (les mêmes mots que l'application) ---------- */
  const JOUR = 86400000;
  /** Un temps de course garde ses secondes, même rond : « 25:00 », « 1:02:14 ». */
  const chrono = (min) => { const s = Math.round(min * 60), h = Math.floor(s / 3600), reste = minSec((s % 3600) / 60); return h ? `${h}:${reste.padStart(5, "0")}` : reste; };
  const nomMarque = (r) => (r.kind === "time" && r.km ? F().markDistance(r.km, root.TitanInsights?.swims?.(r.sport)) : r.kind === "distance" ? T("marque.distance") : r.kind === "elevation" ? T("marque.denivele") : r.kind === "duration" ? T("marque.duree") : r.kind === "climbing" ? T("marque.cotation") : r.nom);
  function ecrireMarque(r, v) {
    if (typeof v === "string") return v;
    if (r.kind === "time") return chrono(v);
    if (r.unite === "rép.") return valeur("reps", v);
    return r.unite === "min" ? F().duration(v) : F().recordValue(r.unite, v);
  }
  /** « −18 s », « −1 min 10 », « +1,6 km ». Le gain est toujours un progrès : le signe dit seulement dans quel sens la mesure va. */
  function ecrireGain(r, gain) {
    if (r.kind !== "time") return `${r.sens < 0 ? "−" : "+"}${ecrireMarque(r, gain)}`;
    const s = Math.round(gain * 60), min = Math.floor(s / 60), reste = s % 60;
    return `−${min ? `${min} min${reste ? ` ${String(reste).padStart(2, "0")}` : ""}` : `${s} s`}`;
  }
  /** Un mois suffit pour une date ancienne ; tout près, il faut le jour. */
  const proche = (d, now) => now.getTime() - d.getTime() < 45 * JOUR;
  const moisLong = (d, now) => d.toLocaleDateString("fr-FR", { month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) });
  const jourAnnee = (d, now) => (d.getFullYear() === now.getFullYear() ? jourMois(d) : premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" })));
  const jourLong = (d) => premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }));
  /** « 11 décembre » ; l'année seulement si elle n'est pas celle d'aujourd'hui. */
  const jourDuMois = (d, now) => premier(d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", ...(d.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }) }));
  /** Un mois abrégé finit déjà par un point : la phrase n'en ajoute pas un second. */
  const situer = (cle, d, now, v) => (proche(d, now) ? T(`marque.${cle}Jour`, { ...v, jour: jourMois(d) }) : T(`marque.${cle}`, { ...v, moment: moisLong(d, now) })).replace(/\.\.$/, ".");
  /** « 14 oct., −18 s depuis juin ». */
  function quandEtGain(r, now, dire = jourAnnee) {
    if (!r.date) return "";
    const date = dire(r.date, now);
    if (!r.avant) return T("marque.premier", { jour: date });
    // F6 : « −2 coups » se lit mal quand moins vaut mieux. La valeur d'avant se comprend seule.
    if (r.kind === "mesure") return `${date}, ${T("marque.contre", { valeur: ecrireMarque(r, r.avant.valeur) })}`;
    return `${date}, ${r.gain ? situer("depuis", r.avant.date, now, { gain: ecrireGain(r, r.gain) }) : T("marque.contre", { valeur: ecrireMarque(r, r.avant.valeur) })}`;
  }
  /** Le dernier record : quand, puis ce qu'il est et ce qu'il a battu. */
  function dernier(r, now) {
    const ecart = Math.round((F().startOfDay(now).getTime() - F().startOfDay(r.date).getTime()) / JOUR), nom = nomMarque(r);
    const quand = ecart <= 0 ? T("marque.nouveauAujourdhui") : ecart < 7 ? T("marque.nouveau", { jour: r.date.toLocaleDateString("fr-FR", { weekday: "long" }) }) : T("marque.dernier", { jour: jourAnnee(r.date, now) });
    if (r.kind === "mesure") return { quand, nom: direRecord(r), suite: `${T("marque.avantLe", { valeur: ecrireMarque(r, r.avant.valeur), jour: jourDuMois(r.avant.date, now) })}` };
    return { quand, nom, suite: `${r.gain ? `${ecrireGain(r, r.gain)}. ` : ""}${situer("avant", r.avant.date, now, { valeur: ecrireMarque(r, r.avant.valeur) })}` };
  }
  /** Ce qui distingue deux marques proches, sans la règle : les répétitions et la variante d'une charge, l'échelle d'une cotation. */
  function precision(r) {
    const charge = /réalisée sur (\d+) répétitions\.(?: Variante : (.*?)\.)?/.exec(r.contexte);
    if (charge) return [valeur("reps", Number(charge[1])), charge[2] ? T("marque.variante", { nom: charge[2] }) : ""].filter(Boolean).join(", ");
    return r.kind === "climbing" ? (/^(.*)\. Les systèmes de cotation restent séparés\.$/.exec(r.contexte)?.[1] || "").replace(/ · /g, ", ") : "";
  }
  /** Chaque fois que la marque est tombée, en courbe. Une seule fois : pas de courbe. */
  function histoire(r) {
    if (r.suite.length < 2) return "";
    const points = r.suite.map((m) => m.points), textes = r.suite.map((m) => ecrireMarque(r, m.valeur)), dates = r.suite.map((m) => m.date);
    const ecrit = (v) => textes[points.indexOf(v)], recent = textes.at(-1);
    return UI.ligne({ phrase: T("marque.monte", { recent, avant: sansRepeter(textes.at(-2), recent) }), valeurs: points, libelles: dates.map(jourLong), reperes: reperesDates(dates), famille: S().familyOf(r.sport),
      inverse: r.kind === "time" || r.sens < 0, sens: r.kind === "time" || r.sens < 0 ? T("repere.plusHaut") : "", format: ecrit, court: ecrit, tableau: false });
  }
  const marque = { nom: nomMarque, ecrire: ecrireMarque, gain: ecrireGain, quandEtGain, dernier, precision, histoire, jourLong };

  /* ---------- Ce que chaque vue pose autour de son contenu ---------- */
  /** Le temps estimé d'une somme, sous elle ; rien quand toutes les durées sont notées. */
  const estimees = (minutes) => (minutes ? `<p class="t-secondaire" data-estimees>${ecrire(T("estimees", { duree: valeur("min", minutes) }))}</p>` : "");
  /** « Voir les N séances » : N est ce que la liste montrera. Une séance refusée ou à vérifier y est, sans être dans les chiffres : c'est dit. */
  function versListe({ du, au, sport = "", comptees }) {
    const n = (root.state?.history || []).filter((l) => { const jour = root.TitanTraining.dayOf(l); return (!sport || (root.TitanStructure?.sportsDe(l) ?? [l.sport]).includes(sport) || l.sport === sport) && jour >= du && jour <= au; }).length;
    return comptees ? UI.rangee({ titre: T("voirSeances", { n: Math.max(n, comptees) }), detail: n > comptees ? T("horsCompte", { n: n - comptees }) : "", href: `/journal?du=${du}&au=${au}${sport ? `&sport=${encodeURIComponent(sport)}` : ""}` }) : "";
  }

  /** Seulement quand les séances de cet appareil ne sont pas toutes là : sinon, silence. */
  function couverture() {
    const c = root.TitanHistoryWindow?.describe?.(root.titanHistoryCoverageOf?.(root.state?.user?.id || ""), { online: root.navigator?.onLine, loading: root.titanHistoryLoading === true });
    return c && c.state !== "complete" ? UI.bandeau({ texte: T("partielle"), attrs: { "data-coverage": c.state } }) : "";
  }
  /** Une vue ouverte depuis une autre a son titre et son retour ; sans fille, l'en-tête redevient celui de Progrès.
      @param {Element} page @param {{ vue: string, titre: string, retour: string } | null} fille */
  // Sur un ordinateur, la colonne ouvre « Statistiques » ou « Records » : la page porte ce mot. La liste des séances est « Progrès », partout.
  const colonne = root.matchMedia?.("(min-width: 1100px)");
  const titreVue = (h) => (colonne?.matches && h.querySelector('nav a[aria-current]:not([href="/journal"])')?.textContent) || T("titre");
  colonne?.addEventListener?.("change", () => { const h = root.document.querySelector(".pg-main > header:not(.fille)"); if (h) h.querySelector("h1").textContent = titreVue(h); });
  function entete(page, fille) {
    const h = page.querySelector("header");
    if (fille) /** @type {HTMLElement} */ (page).dataset.vue = fille.vue; else page.removeAttribute("data-vue");
    h.classList.toggle("fille", Boolean(fille));
    h.querySelector("h1").textContent = fille?.titre || titreVue(h);
    root.document.body.toggleAttribute("data-fille", Boolean(fille));
    const la = h.querySelector("[data-retour]");
    if (la && fille && la.getAttribute("href") === fille.retour) return;
    la?.remove();
    if (fille) h.insertAdjacentHTML("afterbegin", UI.boutonIcone({ icone: "chevronLeft", nom: T("retour"), href: fille.retour, attrs: { "data-retour": true } }));
  }

  /* ---------- Trop peu de séances ---------- */
  const EXEMPLE = [30, 55, 0, 70, 45, 90, 60, 110, 80, 0, 95, 130];
  function vide(f) {
    const nom = f.sport ? ` ${de(nomCourt(f.sport))}` : "";
    // Dès la première séance, la vraie barre et la place des suivantes ; l'exemple ne sert qu'à qui n'a encore rien noté.
    const now = new Date(), image = f.premieres?.length ? UI.places({ faites: f.premieres.map((x) => ({ valeur: x.minutes, texte: valeur("min", x.minutes), jour: jourAnnee(x.date, now) })), reste: f.manque })
      : `<p class="t-legende">${ecrire(T("exemple"))}</p>${UI.crete({ nom: T("exemple"), minutes: EXEMPLE })}`;
    if (!f.manque) return UI.vide({ image, phrase: T("periodeVide", { sport: nom, periode: T(`surPeriode.${f.periode}`) }), bouton: { libelle: T("voirTout"), genre: "second", attrs: { "data-periode": "tout" } } });
    const faites = f.seances ? `<h2 class="t-section">${ecrire(f.totaux.minutes ? T("dejaNotees", { seances: T("seances", { n: f.seances }), duree: valeur("min", f.totaux.minutes) }) : T("seances", { n: f.seances }))}</h2>${estimees(f.estimees)}` : "";
    return `${faites}${UI.vide({ image, phrase: f.manque === 1 ? T("encoreUne", { sport: nom }) : T("encore", { n: f.manque, sport: nom }), bouton: { libelle: T("noter"), seance: true, icone: "plus", href: f.sport ? `/training?sport=${encodeURIComponent(f.sport)}` : "/training" } })}`;
  }

  /* ---------- Les étiquettes et leurs feuilles ---------- */
  const nomSport = (id) => (id ? nomCourt(id) : T("tousSports"));
  const etiquettes = ({ sport, periode }, { periode: avecPeriode = true } = {}) =>
    `<div class="puces">${UI.filtre({ libelle: nomSport(sport), actif: Boolean(sport), icone: sport ? S().iconOf(sport) : "", choix: true, attrs: { "data-filtre": "sport" } })}${avecPeriode ? UI.filtre({ libelle: T(`periodes.${periode}`), choix: true, attrs: { "data-filtre": "periode" } }) : ""}</div>`;

  const api = { TOTAUX: Object.keys(TOTAUX), marque, estimees, versListe, couverture, entete, lireFiltre, garderFiltre, valeur, phrase, direRepere, reperes, libelles, enHeures, dessin, reperesDates, courbes, tableau, lignesValeurs, vide, etiquettes, nomSport, nomCourt, de, minuscule, lireTotaux, garderTotaux, totauxChoisis, chiffres, totaux, optionsSport, autresMesures, adresseMesure };
  root.TitanProgres = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
