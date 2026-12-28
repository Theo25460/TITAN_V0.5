/* TITAN · Lire un partage du Fil (mission F39). Le serveur rend un titre, une phrase et un sport : « 62 km en 2 h 41, 1 180 m de dénivelé ».
   Ce qui s'y reconnaît devient des chiffres et un dessin ; le reste demeure la phrase de la personne, mot pour mot. Rien n'est deviné.
   L'application écrit ses mesures dans le titre (« Trail, 10,8 km, 1 h 30 ») : elles se lisent de la même façon.
   Module sans interface, le même sur le site et dans l'application (mobile/src/core/web). */
(function (root) {
  "use strict";
  const ESPACE = /[\s\u00a0\u202f]+/g;
  /** « 1 180 », « 1,400 », « 21,3 » → un nombre. Trois chiffres après un séparateur sont des milliers, sauf pour des kilomètres. */
  const nombre = (s, km = false) => { const t = String(s).replace(ESPACE, ""); return Number(km || !/^\d{1,3}([.,]\d{3})+$/.test(t) ? t.replace(",", ".") : t.replace(/[.,]/g, "")); };
  const N = "(\\d[\\d .,]*)", re = (s) => new RegExp(`^${s}$`, "i");
  const MONTEE = "(?:de dénivelé|de d\\+|d\\+|of climbing|of elevation gain|elevation gain|höhenmeter|hm)";
  const REGLES = [
    [re(`\\+?${N} ?m ${MONTEE}`), "denivele", "m"], [re(`\\+${N} ?m`), "denivele", "m"],
    [re(`${N} ?km`), "distance", "km"], [re(`${N} ?m`), "distance", "m"],
    [re(`${N} ?km/h`), "vitesse", "km/h"],
    [re(`${N} ?(kg|t)(?: (?:soulevés?|lifted|bewegt))?`), "volume", ""],
    [re("(\\d+) (?:exercices?|exercises?|übung(?:en)?)"), "exercices", ""], [re("(\\d+) (?:séries?|sets?|sätze?|satz)"), "series", ""],
    [re("(\\d+) (?:répétitions?|reps?|repetitions?|wiederholung(?:en)?)"), "repetitions", ""],
  ];
  const ALLURE = /^(\d{1,2}:\d{2}) ?(\/ ?(?:km|100 ?m|500 ?m))$/i, DUREE = /^(?:(\d{1,3}) ?h(?: ?(\d{1,2}))?(?: ?min)?)?(?:(?:^| )?(\d{1,3}) ?min)?(?: ?(\d{1,2}) ?s)?$/i;
  /** Un morceau de phrase, s'il dit une mesure et rien d'autre. */
  function mesure(brut) {
    const s = String(brut).replace(ESPACE, " ").trim();
    if (!s || !/\d/.test(s)) return null;
    const a = ALLURE.exec(s);
    if (a) return { cle: "allure", valeur: a[1], unite: a[2].replace(/ /g, "").replace("100m", "100 m").replace("500m", "500 m") };
    const d = DUREE.exec(s);
    if (d) { const minutes = Number(d[1] || 0) * 60 + Number(d[2] || 0) + Number(d[3] || 0) + Number(d[4] || 0) / 60; return minutes ? { cle: "duree", ...(d[1] || d[4] ? { valeur: s, unite: "" } : { valeur: d[3], unite: "min" }), minutes } : null; }
    for (const [regle, cle, unite] of REGLES) {
      const m = regle.exec(s);
      if (m) return { cle, valeur: m[1].trim(), unite: unite || (cle === "volume" ? m[2] : ""), n: nombre(m[1], unite === "km") };
    }
    return null;
  }
  // « 62 km en 2 h 41 » : deux mesures. Une virgule entre deux chiffres est une décimale.
  const morceaux = (s) => String(s || "").split(/ · |, (?=\S)| (?:en|in) (?=\d)/).map((x) => x.trim()).filter(Boolean);

  /** @param {any} m un partage du serveur
      @returns {{ titre: string, mesures: any[], reste: string, log: any }} log : de quoi dessiner la séance (image-seance.js), ou null */
  function lire(m) {
    let titre = String(m?.title || "").replaceAll(" · ", ", ").trim();
    // Un partage avec tracé garde ses mots tels quels : une distance exacte ou une allure à côté du dessin aiderait à retrouver un domicile (F41).
    if (m?.trace) return { titre, mesures: [], reste: String(m.detail || "").replaceAll(" · ", ", ").trim(), log: m.kind === "session" && m.sport ? { sport: String(m.sport), trace: m.trace, unit: "", val: 0, details: {} } : null };
    const dits = morceaux(m?.detail), lus = dits.map(mesure), mesures = [], poser = (x) => { if (!mesures.some((y) => y.cle === x.cle)) mesures.push(x); };
    // Une phrase à moitié comprise reste une phrase : des chiffres d'un côté et des bouts de mots de l'autre ne se liraient pas.
    const compris = dits.length > 0 && lus.every(Boolean);
    if (compris) lus.forEach(poser);
    const [nom, ...suite] = titre.split(/, (?=\S)/), dansTitre = suite.map(mesure);
    if (m?.kind === "session" && suite.length && dansTitre.every(Boolean)) { titre = nom; dansTitre.forEach(poser); }
    // « 12 km de trail », « Trail de 12 km » : la distance est dans le nom. Il reste entier, et le chiffre se voit aussi.
    const nommee = m?.kind === "session" && !mesures.some((x) => x.cle === "distance") && /^(\d[\d.,]*) ?km\b|\bde (\d[\d.,]*) ?km$/i.exec(titre.replace(ESPACE, " "));
    if (nommee) mesures.unshift({ cle: "distance", valeur: nommee[1] || nommee[2], unite: "km", n: nombre(nommee[1] || nommee[2], true) });
    const de = (cle) => mesures.find((x) => x.cle === cle), dist = de("distance"), duree = de("duree")?.minutes || 0;
    const log = m?.kind === "session" && m?.sport && (dist || duree)
      ? { sport: String(m.sport), unit: dist ? dist.unite : "min", val: dist ? dist.n : duree, details: { duration: duree, ...(de("denivele") ? { elevation: de("denivele").n } : {}) } } : null;
    return { titre, mesures: mesures.slice(0, 3), reste: compris ? "" : String(m?.detail || "").replaceAll(" · ", ", ").trim(), log };
  }

  const api = { lire, mesure };
  root.TitanPartage = api;
  if (typeof module !== "undefined") module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
