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
  };
  const valeur = (mesure, v) => (VALEUR[mesure] || ((x) => F().number(x)))(v);
  /** « 18 km, contre 13 » : l'unité ne se répète pas. Une durée garde les siennes. */
  const sansRepeter = (avant, recent) => { const u = / (km|m|kg|t|reps|\/km|\/100 m|km\/h)$/.exec(recent)?.[0]; return u && avant.endsWith(u) ? avant.slice(0, -u.length) : avant; };
  const minuscule = (nom) => (/^[A-ZÀ-Ý]{2}/.test(nom) ? nom : nom.charAt(0).toLocaleLowerCase("fr-FR") + nom.slice(1));
  /** « de course à pied », « d’escalade ». */
  const de = (nom) => (/^[aeiouyâéèêîôûh]/i.test(nom) ? `d’${minuscule(nom)}` : `de ${minuscule(nom)}`);

  /* ---------- La phrase d'une courbe ---------- */
  const VERBES = { running: "cours", trail: "cours", cycling: "roules", walking: "marches", hiking: "marches" };
  function verbe(r, f) {
    if (r.mesure === "kg") return T("verbes.souleves");
    if (r.id !== "volume") return T("verbes.bouges");
    return T(`verbes.${VERBES[f.sport] || (f.forme === "swim" ? "nages" : f.famille === "endurance" && S().profileOf(f.sport) === "cycling" ? "roules" : "bouges")}`);
  }
  const comparer = (t, ecrit) => { const recent = ecrit(t.recent, t.recentTexte); return { recent, avant: sansRepeter(ecrit(t.avant, t.avantTexte), recent) }; };

  /** @returns {{ titre: string, detail: string }} la réponse, et la mesure dont elle parle */
  function phrase(r, f) {
    const ecrit = (v, t) => t || valeur(r.mesure, v), par = T(`par.${f.pas}`);
    if (r.forme === "barres") {
      if (r.tendance) return { titre: T(r.tendance.sens, { verbe: verbe(r, f), par, ...comparer(r.tendance, ecrit) }), detail: "" };
      return { titre: T("moyenne", { valeur: valeur(r.mesure, r.moyenne || 0), par }), detail: "" };
    }
    if (r.id === "regularite") return { titre: T("regularite", { actives: r.actives, unites: T(`unites.${r.pas}`, { n: r.actives }).replace(/^\d+ /, ""), sur: r.sur }), detail: "" };
    if (r.id === "temps") return { titre: T("tempsParSport", { nom: r.parts[0].nom, part: Math.round((r.parts[0].minutes / r.total) * 100) }), detail: "" };
    if (r.id === "programme") {
      const l = f.sport ? r.autre || r.lignes[0] : r.lignes.reduce((a, b) => (b.actives > a.actives ? b : a));
      return { titre: T(!f.sport ? "programmeTous" : r.autre ? "programmeAussi" : "programmeSeul", { nom: l.nom, actives: l.actives, sur: l.sur }), detail: T("detailProgramme") };
    }
    const dernier = ecrit(r.valeurs.at(-1), r.textes.at(-1));
    if (r.id === "ressenti") return { titre: T("ressenti", { valeur: valeur("sur10", root.TitanQuestions.median(r.valeurs)) }), detail: "" };
    const sens = r.tendance?.sens || "seule", dit = r.tendance ? comparer(r.tendance, ecrit) : { recent: dernier };
    if (r.id === "allure") {
      const nage = r.mesure === "min/100 m", unite = nage ? "m" : "km", genre = r.mesure === "km/h" ? "Vitesse" : "Allure", du = Math.round(r.de), au = Math.round(r.a);
      return { titre: T(`${genre.toLowerCase()}.${sens}`, dit), detail: T(`detail${genre}.${du === au ? "egale" : "entre"}`, { de: du, a: au, unite }) };
    }
    if (r.id === "cotation") return { titre: T(`cotation.${sens}`, dit), detail: "" };
    return { titre: T(`charge.${sens}`, { nom: r.nom, ...dit }), detail: T(r.mesure === "kg" ? "detailCharge" : "detailRepetitions") };
  }

  /* ---------- Les repères sous une courbe ---------- */
  const jourMois = (d) => d.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  const moisCourt = (d, annee) => d.toLocaleDateString("fr-FR", { month: "short", ...(annee ? { year: "numeric" } : {}) });
  const troisAuPlus = (xs) => (xs.length <= 3 ? xs : [xs[0], xs[Math.floor((xs.length - 1) / 2)], xs.at(-1)]);
  const reperesSemaines = (debuts) => (debuts.length <= 6
    ? [0, debuts.length - 1].map((index) => ({ index, texte: jourMois(debuts[index]) }))
    : troisAuPlus(debuts.flatMap((d, index) => (index && debuts[index - 1].getMonth() === d.getMonth() ? [] : [{ index, texte: moisCourt(d) }]))));
  /** Trois au plus : des jours, des mois ou des années selon la période. */
  function reperes(f) {
    const debuts = f.tranches.map((t) => t.debut);
    if (f.pas === "semaine") return reperesSemaines(debuts);
    const long = debuts.length > 12;
    return troisAuPlus(debuts.map((d, index) => ({ index, texte: f.pas === "annee" ? String(d.getFullYear()) : moisCourt(d, long) })));
  }
  const libelle = (d, pas) => (pas === "semaine" ? T("semaineDu", { jour: jourMois(d) }) : pas === "mois" ? d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" }) : String(d.getFullYear()));
  const libelles = (f) => f.tranches.map((t) => libelle(t.debut, f.pas));

  /* ---------- Les courbes ---------- */
  function dessin(r, f) {
    const { titre, detail } = phrase(r, f), commun = { phrase: titre, detail, reperes: reperes(f), libelles: libelles(f), famille: f.famille || "" };
    if (r.forme === "barres") return UI.barres({ ...commun, valeurs: r.valeurs, moyenne: r.moyenne, format: (v) => valeur(r.mesure, v) });
    if (r.forme === "crete") return UI.crete({ ...commun, nom: titre, minutes: r.valeurs, format: (v) => valeur("min", v) });
    if (r.forme === "parts") return UI.parts({ phrase: titre, detail, lignes: r.parts.slice(0, 4).map((p) => ({ nom: p.nom, famille: p.famille, valeur: p.minutes, texte: valeur("min", p.minutes) })) });
    if (r.forme === "programme") {
      const debuts = r.debuts.map((k) => new Date(`${k}T12:00:00`));
      return UI.programme({ phrase: titre, detail, lignes: r.lignes, reperes: reperesSemaines(debuts), libelles: debuts.map((d) => libelle(d, "semaine")) });
    }
    const dates = r.dates, long = dates.length && dates.at(-1).getTime() - dates[0].getTime() > 300 * 86400000;
    const marques = troisAuPlus(dates.map((d, index) => ({ index, texte: long ? moisCourt(d, true) : jourMois(d) }))).filter((m, k, tous) => dates.length > 4 || k === 0 || k === tous.length - 1);
    return UI.ligne({ ...commun, reperes: marques, libelles: dates.map((d) => (r.par === "seance" ? d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : libelle(d, r.par))), valeurs: r.valeurs, inverse: r.inverse,
      format: (v) => { const k = r.valeurs.indexOf(v); return r.textes[k] || (r.mesure === "sur10" ? F().number(v, 1) : valeur(r.mesure, v)); } });
  }
  /** Chaque réponse et le bouton qui ouvre ses valeurs (ACS-02). */
  const reponse = (r, f) => `<section class="reponse" data-reponse-id="${esc(r.id)}">${dessin(r, f)}${UI.boutonIcone({ icone: "chevron", nom: T("valeurs", { phrase: phrase(r, f).titre }), attrs: { "data-valeurs": r.id } })}</section>`;
  const courbes = (f) => f.reponses.map((r) => reponse(r, f)).join("");

  /* ---------- Trop peu de séances ---------- */
  const EXEMPLE = [30, 55, 0, 70, 45, 90, 60, 110, 80, 0, 95, 130];
  function vide(f) {
    const nom = f.sport ? ` ${de(S().label(f.sport))}` : "";
    const image = `<p class="t-legende">${ecrire(T("exemple"))}</p>${UI.crete({ nom: T("exemple"), minutes: EXEMPLE })}`;
    if (!f.manque) return UI.vide({ image, phrase: T("periodeVide", { sport: nom, periode: T(`surPeriode.${f.periode}`) }), bouton: { libelle: T("voirTout"), genre: "second", attrs: { "data-periode": "tout" } } });
    const faites = f.seances ? `<h2 class="t-section">${ecrire(T("dejaNotees", { seances: T("seances", { n: f.seances }), duree: valeur("min", f.totaux.minutes) }))}</h2>` : "";
    return `${faites}${UI.vide({ image, phrase: f.manque === 1 ? T("encoreUne", { sport: nom }) : T("encore", { n: f.manque, sport: nom }), bouton: { libelle: T("noter"), seance: true, icone: "plus", href: f.sport ? `/training?sport=${encodeURIComponent(f.sport)}` : "/training" } })}`;
  }

  /* ---------- Les étiquettes et leurs feuilles ---------- */
  const nomSport = (id) => (id ? S().label(id) : T("tousSports"));
  const etiquettes = ({ sport, periode }, { periode: avecPeriode = true } = {}) =>
    `<div class="puces">${UI.filtre({ libelle: nomSport(sport), actif: Boolean(sport), icone: sport ? S().iconOf(sport) : "", choix: true, attrs: { "data-filtre": "sport" } })}${avecPeriode ? UI.filtre({ libelle: T(`periodes.${periode}`), choix: true, attrs: { "data-filtre": "periode" } }) : ""}</div>`;

  const api = { lireFiltre, garderFiltre, valeur, phrase, reperes, libelles, dessin, courbes, vide, etiquettes, nomSport, de, minuscule };
  root.TitanProgres = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
