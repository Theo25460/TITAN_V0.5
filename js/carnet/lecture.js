/* TITAN · La page qui lit un carnet (lire-mon-carnet.html, mission F21). Sans compte, sans réseau, sans rien envoyer ni garder.
   Le fichier est une donnée d'inconnu : tout son texte passe par textContent, aucune adresse n'en sort, sa taille, sa profondeur et son nombre de
   séances sont bornés avant l'affichage (js/core/carnet-scelle.js), et un mois ne se dessine que quand on l'ouvre. */
(function (root) {
  "use strict";
  const C = root.TitanCarnetScelle, G = root.TitanCarnetCachet, MOTS = root.TitanCarnetTextes, ici = document.getElementById("carnet");
  if (!C || !G || !MOTS || !ici) return;
  const LONG = 2000, PAR_PAGE = 100;
  const demandee = (navigator.languages || [navigator.language]).map((l) => String(l).slice(0, 2)).find((l) => Object.hasOwn(MOTS, l));
  let langue = demandee || "fr", lu = null, erreur = null, tour = 0;

  const T = (cle, v = {}) => { let o = MOTS[langue]; for (const k of cle.split(".")) o = o?.[k]; return remplir(o, v); };
  const remplir = (o, v) => (Array.isArray(o) ? o.map((x) => remplir(x, v)) : String(o ?? "").replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? "")));
  const N = (cle, n) => T(cle, { n: nb(n) })[n > 1 ? 1 : 0];
  const objet = (v) => (v && typeof v === "object" && !Array.isArray(v) ? v : {});
  const liste = (v) => (Array.isArray(v) ? v : []);
  const texte = (v) => { const t = v !== null && typeof v === "object" ? "" : String(v ?? ""); return t.length > LONG ? `${t.slice(0, LONG)}…` : t; };
  const nb = (v) => Number(v || 0).toLocaleString(langue, { maximumFractionDigits: 2 });
  const zoneBonne = (z) => { try { new Intl.DateTimeFormat("fr", { timeZone: z }); return typeof z === "string" && z ? z : undefined; } catch { return undefined; } };
  const jour = (v, options = {}) => { const d = new Date(v); return Number.isFinite(d.getTime()) ? premier(d.toLocaleDateString(langue, { day: "numeric", month: "long", year: "numeric", ...options })) : ""; };
  /** Le premier du mois s'écrit « 1er » en français. */
  const premier = (t) => (langue === "fr" ? t.replace(/(^|\s)1 (?=\p{L})/u, "$11er ") : t);
  const heure = (v, z) => { const d = new Date(v); return Number.isFinite(d.getTime()) ? premier(d.toLocaleString(langue, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: zoneBonne(z) })) : ""; };

  /** Un nœud et ce qu'il contient. Un texte reste un texte. */
  function h(nom, attrs = {}, ...dedans) {
    const e = document.createElement(nom);
    for (const [k, v] of Object.entries(attrs)) { if (v === false || v === null || v === undefined) continue; if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : String(v)); }
    e.append(...dedans.flat().filter((x) => x !== null && x !== undefined && x !== false && x !== ""));
    return e;
  }
  const p = (t, classe = "") => (t ? h("p", classe ? { class: classe } : {}, t) : null);
  const paire = (nom, valeur) => (valeur === "" || valeur === null || valeur === undefined ? null : h("div", { class: "paire" }, h("dt", {}, texte(nom)), h("dd", {}, valeur instanceof Node ? valeur : texte(valeur))));

  /* ---------- Une séance ---------- */
  const sport = (id) => { const s = lu.fichier.contenu.sports; return s && Object.hasOwn(objet(s), id) ? objet(s[id]) : {}; };
  const nomSport = (id) => texte(sport(id).nom || id);
  function mesureDe(id, cle, v) {
    const m = objet(sport(id).mesures), dit = Object.hasOwn(m, cle) ? objet(m[cle]) : {};
    return [texte(dit.nom || cle), `${valeur(v)}${dit.unite ? ` ${texte(dit.unite)}` : ""}`];
  }
  const valeur = (v) => (v === null || v === undefined || v === "" ? T("rien") : typeof v === "boolean" ? T(v ? "oui" : "non") : typeof v === "number" ? nb(v) : Array.isArray(v) ? v.slice(0, 50).map(valeur).join(", ") : typeof v === "object" ? Object.entries(v).slice(0, 50).map(([k, x]) => `${k} ${valeur(x)}`).join(", ") : texte(v));
  const mesuree = (s) => (typeof s.valeur === "number" ? `${nb(s.unite === "m" ? Math.round(s.valeur) : s.valeur)} ${texte(s.unite)}`.trim() : typeof s.minutes === "number" ? T("min", { n: nb(s.minutes) }) : "");
  function exercices(l) {
    const vus = liste(l).slice(0, 100).map(objet);
    return vus.length ? h("ul", { class: "exos" }, vus.map((x) => {
      const series = liste(x.setRows).slice(0, 60).map(objet).map((r, i) => {
        const dit = [typeof r.weight === "number" || typeof r.weight === "string" && r.weight ? `${valeur(r.weight)} kg` : "", r.reps !== undefined && r.reps !== null && r.reps !== "" ? T("reps", { n: valeur(r.reps) }) : ""].filter(Boolean).join(" × ");
        const reste = Object.entries(r).filter(([k, v]) => !["weight", "reps"].includes(k) && v !== "" && v !== null && v !== false).slice(0, 12).map(([k, v]) => `${k.length < 4 ? k.toUpperCase() : k} ${valeur(v)}`).join(", ");
        return h("li", {}, `${T("serie", { n: i + 1 })} : ${[dit, reste].filter(Boolean).join(", ") || T("rien")}`);
      });
      return h("li", {}, h("strong", {}, texte(x.name || x.id || "?")), series.length ? h("ul", {}, series) : null);
    })) : null;
  }
  function correction(c, s) {
    const avant = objet(objet(c).avant), lignes = [];
    for (const [k, v] of Object.entries(avant).slice(0, 20)) {
      const nom = T(`champ.${k}`) || k;
      if (k === "exercices") lignes.push(paire(nom, exercices(v) || T("rien")));
      else if (k === "mesures") for (const [m, x] of Object.entries(objet(v)).slice(0, 40)) lignes.push(paire(...mesureDe(s.sport, m, x)));
      else lignes.push(paire(nom, k === "sport" ? nomSport(v) : k === "debut" ? heure(v, objet(s.details).timezone) : k === "minutes" && typeof v === "number" ? T("min", { n: nb(v) }) : valeur(v)));
    }
    return h("div", { class: "avant" }, p(T("avant", { le: jour(objet(c).le) }), "second"), h("dl", {}, lignes));
  }
  const CONNUS = ["bio", "extras", "exercises", "timezone", "zoneSource", "deviceZone", "performedAt", "schemaVersion", "val1", "val2", "gpxFingerprint", "hasGpx", "unitOverride", "elevation", "summary", "tags", "gpxStats"];
  const UNITES = { elevation: "m", ascent: "m", descent: "m", movingMinutes: "min", pauseMinutes: "min" };
  const nomme = (o, cles) => cles.filter((k) => (typeof o[k] === "number" ? o[k] > 0 : typeof o[k] === "string" || Array.isArray(o[k]))).map((k) => paire(T(`autre_champ.${k}`), `${typeof o[k] === "number" ? nb(Math.round(o[k] * 10) / 10) : valeur(o[k])}${UNITES[k] ? ` ${UNITES[k]}` : ""}`));
  /** Le temps de chaque kilomètre. Le chemin lui-même n'est pas dans un carnet. */
  function parKilometre(g) {
    const kilometres = liste(g.splits).slice(0, 200).map(objet).filter((x) => typeof x.durationSeconds === "number" && x.durationSeconds > 0);
    const temps = (n) => `${Math.floor(Math.round(n) / 60)}:${String(Math.round(n) % 60).padStart(2, "0")}`;
    return kilometres.length ? h("section", {}, h("h4", {}, T("parKm")), h("dl", {}, kilometres.map((x, i) => paire(T("km", { n: i + 1 }), temps(x.durationSeconds))))) : null;
  }
  /** Les chiffres de l'enregistrement que la fiche ne dit pas déjà : la distance et la durée y sont. */
  const enPlus = (s, d, g) => ["movingMinutes", "pauseMinutes", "ascent", "descent"].filter((k) => !(k === "ascent" && d.elevation) && !(k === "movingMinutes" && Math.round(g[k]) === Math.round(s.minutes)));
  function detail(s) {
    const d = objet(s.details), g = objet(d.gpxStats), mesures = Object.entries(objet(d.extras)).slice(0, 80), exos = exercices(d.exercises), rpe = objet(d.bio).rpe, reste = Object.keys(d).some((k) => !CONNUS.includes(k)), corrections = liste(s.corrections).slice(0, 50);
    return h("div", { class: "detail" },
      p(s.archivee ? T("archivee") : "", "second"), p(s.ecartee ? T("ecartee") : "", "second"), p(s.historique ? T("historique") : "", "second"),
      h("dl", {}, paire(T("duree"), typeof s.minutes === "number" ? T("min", { n: nb(s.minutes) }) : ""), paire(T("ressenti"), typeof rpe === "number" ? T("sur10", { n: nb(rpe) }) : ""),
        paire(T("gagne"), typeof s.xp === "number" && s.xp > 0 ? nb(s.xp) : ""), paire(T("note"), s.note), mesures.map(([k, v]) => paire(...mesureDe(s.sport, k, v))), nomme(d, ["elevation", "summary", "tags"]), nomme(g, enPlus(s, d, g))),
      parKilometre(g),
      exos && h("section", {}, h("h4", {}, T("exercices")), exos),
      corrections.length ? h("section", {}, h("h4", {}, T("corrections")), corrections.map((c) => correction(c, s))) : null,
      reste ? p(T("reste"), "second") : null);
  }
  /** Un volet dont le contenu ne se dessine qu'à la première ouverture. */
  function volet(classe, tete, dessiner) {
    const d = h("details", { class: classe, ontoggle: () => { if (d.open && d.childElementCount === 1) { let corps; try { corps = dessiner(); } catch { corps = p(T("erreur.ABIME")[0]); } d.append(corps); } } }, h("summary", {}, tete));
    return d;
  }
  const ligne = (s) => volet("seance", [h("span", { class: "quoi" }, h("strong", {}, nomSport(s.sport)), h("span", { class: "second" }, heure(s.debut, objet(s.details).timezone))), h("span", { class: "combien" }, mesuree(s))], () => detail(s));
  function mois(seances) {
    const boite = h("div", { class: "mois-corps" });
    let i = 0;
    const suite = () => {
      boite.append(...seances.slice(i, i += PAR_PAGE).map(ligne));
      if (i < seances.length) boite.append(h("button", { type: "button", class: "bouton second-choix", onclick: (e) => { const b = e.currentTarget; b.remove(); suite(); } }, T("suite")));
    };
    suite();
    return boite;
  }
  function seancesHtml(seances) {
    const groupes = new Map();
    for (const s of seances) { const k = String(s.debut).slice(0, 7); (groupes.get(k) || groupes.set(k, []).get(k)).push(s); }
    return [...groupes].reverse().map(([k, l], i) => {
      const v = volet("mois", [h("span", {}, jour(`${k}-15T12:00:00Z`, { day: undefined })), h("span", { class: "second" }, N("seances", l.length))], () => mois(l.slice().reverse()));
      if (!i) v.open = true;
      return v;
    });
  }

  /* ---------- Le carnet ---------- */
  function sceau() {
    const { fichier, verdict, contenu } = lu, s = objet(fichier.sceau), [titre, phrase] = T(`etat.${verdict.etat}`, { le: jour(verdict.le) });
    // Un carnet jamais scellé n'a pas de cachet : seulement la phrase.
    const dessin = verdict.etat === "libre" ? null : G.noeud(G.dessin(String(s.empreinte), { casse: verdict.etat === "modifie", contenu }));
    return h("section", { class: "sceau", "data-etat": verdict.etat, role: "status" }, dessin, h("div", {}, h("h2", { id: "etat", tabindex: "-1" }, titre), p(phrase), verdict.etat === "scelle" ? p(T("prouve"), "second") : null));
  }
  function resume() {
    const c = lu.fichier.contenu, moi = objet(c.personne), seances = C.seancesDe(lu.fichier), corrigees = seances.filter((s) => liste(s.corrections).length).length, archivees = seances.filter((s) => s.archivee).length;
    return h("section", { class: "resume" }, h("h2", {}, texte(moi.nom) || T("carnet")),
      p([N("seances", seances.length), corrigees ? N("corrigees", corrigees) : "", archivees ? N("archivees", archivees) : ""].filter(Boolean).join(", ")),
      seances.length > 1 ? p(T("periode", { de: jour(seances[0].debut), a: jour(seances.at(-1).debut) }), "second") : null,
      p([typeof moi.niveau === "number" ? T("niveau", { n: nb(moi.niveau) }) : "", typeof moi.xp === "number" ? T("xp", { n: nb(moi.xp) }) : ""].filter(Boolean).join(", "), "second"),
      p(moi.depuis && jour(moi.depuis) ? T("depuis", { le: jour(moi.depuis) }) : "", "second"), p(jour(c.etabli) ? T("etabli", { le: jour(c.etabli) }) : "", "second"),
      p(c.source === "appareil" ? T("appareil") : "", "second"), p(c.sante === "sans" ? T("sansSante") : seances.some((s) => C.SANTE.some((k) => objet(objet(s.details).extras)[k] !== undefined)) ? T("sante") : "", "second"));
  }
  function aventure() {
    const a = objet(lu.fichier.contenu.aventure), atlas = objet(a.atlas), chapitres = liste(a.chapitres).slice(0, 500).map(objet), chronique = liste(atlas.chronique).slice(0, 1000).map(objet);
    if (!a.grade && !chapitres.length && !Object.keys(atlas).length) return null;
    const lignes = [...chapitres.map((x) => ({ le: x.le, dit: `${T("chapitre", { monde: texte(x.monde), n: nb(x.chapitre) })}${x.nom ? `, ${texte(x.nom)}` : ""}` })), ...chronique.map((x) => ({ le: x.le, dit: texte(x.texte) }))].sort((x, y) => (String(x.le) < String(y.le) ? 1 : -1));
    return h("section", {}, h("h2", {}, T("aventure")), p(texte(a.grade)), p(atlas.ouvert && jour(atlas.ouvert) ? T("atlasOuvert", { le: jour(atlas.ouvert) }) : "", "second"), p(typeof atlas.balises === "number" ? N("balises", atlas.balises) : "", "second"),
      lignes.length ? volet("mois", [h("span", {}, N("chronique", lignes.length))], () => h("ul", { class: "chronique" }, lignes.map((l) => h("li", {}, h("span", {}, l.dit), h("span", { class: "second" }, jour(l.le)))))) : null);
  }
  const choisir = () => h("label", { class: "bouton" }, T(lu || erreur ? "autre" : "choisir"), h("input", { type: "file", accept: ".json,application/json", class: "cache", "data-fichier": true, onchange: (e) => ouvrir(e.target.files?.[0]) }));
  const garder = () => (document.documentElement.hasAttribute("data-seule") ? null : h("section", { class: "garder" }, h("h2", {}, T("garderTitre")), p(T("garderAide"), "second"), h("a", { class: "bouton second-choix", href: "/assets/carnet/lire-mon-carnet-titan.html", download: "lire-mon-carnet-titan.html" }, T("garder"))));
  function dessiner(foyer = "") {
    document.documentElement.lang = langue;
    document.title = `${T("titre")} | TITAN`;
    const langues = h("div", { class: "langues", role: "group", "aria-label": T("langue") }, Object.entries({ fr: "Français", en: "English", de: "Deutsch" }).map(([l, nom]) => h("button", { type: "button", lang: l, "aria-pressed": String(l === langue), onclick: () => { langue = l; dessiner(`[lang="${l}"]`); } }, nom)));
    const tete = [h("h1", {}, T("titre"))];
    let corps;
    if (lu) {
      const seances = C.seancesDe(lu.fichier);
      corps = [sceau(), resume(), aventure(), h("section", {}, h("h2", {}, T("liste")), seances.length ? seancesHtml(seances) : p(T("vide"))), h("section", {}, choisir()), garder()];
    } else {
      const [titre, phrase] = erreur ? T(`erreur.${erreur}`) : [];
      corps = [erreur ? h("section", { class: "sceau", "data-etat": "erreur", role: "alert" }, h("div", {}, h("h2", { id: "etat", tabindex: "-1" }, titre), p(phrase))) : p(T("intro")), h("section", { class: "depot" }, choisir(), p(T("deposer"), "second depot-aide")), garder()];
    }
    ici.replaceChildren(langues, ...tete, ...corps.filter(Boolean));
    if (foyer) ici.querySelector(foyer)?.focus();
  }

  /** L'empreinte par l'appareil quand il sait la faire : cinq mille séances en un instant, même sur un vieux téléphone. */
  const hacher = root.crypto?.subtle ? async (t) => Array.from(new Uint8Array(await root.crypto.subtle.digest("SHA-512", new TextEncoder().encode(t))), (x) => x.toString(16).padStart(2, "0")).join("") : null;
  async function ouvrir(f) {
    if (!f) return;
    const n = ++tour;
    lu = null; erreur = null;
    ici.setAttribute("aria-busy", "true");
    ici.replaceChildren(h("h1", {}, T("titre")), h("p", { role: "status" }, T("lecture")));
    try {
      if (f.size > C.LIMITES.octets) throw Object.assign(new Error(), { code: "TROP_GROS" });
      const fichier = C.lire(await f.text()), verdict = await C.verifier(fichier, { nacl: root.nacl, cles: root.TitanCarnetCles, hacher });
      const contenu = verdict.etat === "modifie" ? await C.empreinte(fichier.contenu, { nacl: root.nacl, hacher }) : "";
      if (n !== tour) return;
      lu = { fichier, verdict, contenu };
    } catch (e) {
      if (n !== tour) return;
      erreur = Object.hasOwn(MOTS.fr.erreur, e?.code) ? e.code : "ABIME";
    }
    try { dessiner("#etat"); } catch { lu = null; erreur = "ABIME"; dessiner("#etat"); }
    ici.removeAttribute("aria-busy");
  }
  document.addEventListener("dragover", (e) => { e.preventDefault(); });
  document.addEventListener("drop", (e) => { e.preventDefault(); ouvrir(e.dataTransfer?.files?.[0]); });
  dessiner();
})(window);
