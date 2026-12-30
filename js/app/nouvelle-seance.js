/* TITAN · « Nouvelle séance » (HUMAN DESIGN III, lot L2) : ce qui attend, Refaire, huit sports, Tous, Importer. Le bouton central de
   la barre l'ouvre en feuille par-dessus l'écran courant ; /training montre le même contenu en pleine page (js/app/seance.js).
   Chaque choix est un vrai lien vers la saisie : sans script, ou sur une autre page, il y mène tout seul.
   Rien n'est calculé ici : le journal, les routines et les favoris sont déjà sur la page. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const S = () => root.TitanSports;
  const SEMAINE = 7 * 86400000, SEMAINES = 8, TUILES = 3, HUIT = 8;
  const connu = (id) => Boolean(id && root.SPORTS_CONFIG?.[id]);
  const adresse = (sport) => `/training?sport=${encodeURIComponent(sport)}`;
  const cle = (l) => String(l.client_event_id || l.id || "");
  const nomCourt = (id) => root.TITAN_TEXTES.nouvelle.courts[id] || S().label(id);
  const visuel = (id, cadre = false) => UI.sport({ icone: S().iconOf(id), famille: S().familyOf(id), cadre });
  const parDate = (logs) => (Array.isArray(logs) ? logs : []).filter((l) => l && connu(l.sport) && Number.isFinite(Date.parse(l.date))).sort((a, b) => Date.parse(b.date) - Date.parse(a.date));

  /** « Vélo, Course à pied » : une séance combinée porte le nom de ses sports. Un triathlon garde le sien. */
  function titre(l, nommer = (id) => S().label(id)) {
    const parties = l?.details?.structure?.parts, sports = [...new Set((Array.isArray(parties) ? parties : []).map((p) => p?.sport).filter(connu))];
    return sports.length > 1 && sports.includes(l.sport) ? sports.map(nommer).join(", ") : nommer(l.sport);
  }

  /** « 8 km, 45 min », « 5 exercices », « 1 h 30 » : la séance passée en deux mesures au plus. */
  function resume(l) {
    const F = root.TitanFormat, m = root.TitanProgress.minutesOf(l), exercices = l.details?.exercises?.length;
    const temps = m.minutes && !m.estimated ? F.duration(m.minutes) : "";
    if (l.unit === "km") return [F.distance(l.val), temps].filter(Boolean).join(", ");
    if (l.unit === "m") return [`${F.number(l.val)} m`, temps].filter(Boolean).join(", ");
    return exercices ? texte("nouvelle.exercices", { n: exercices }) : temps || F.duration(m.minutes);
  }

  /** Trois au plus : les sports les plus fréquents des huit dernières semaines, chacun avec sa dernière séance, puis les routines ; une
      place leur est gardée. Après une longue pause, les dernières séances prennent la suite. Même règle : mobile/src/lib/repeat.ts. */
  function aRefaire({ logs = [], routines = [], modeles = [], now = Date.now() } = {}) {
    const tries = parDate(logs), vus = new Map();
    const compter = (liste) => { for (const l of liste) { const v = vus.get(l.sport); if (v) v.n++; else vus.set(l.sport, { l, n: 1 }); } };
    compter(tries.filter((l) => now - Date.parse(l.date) <= SEMAINES * SEMAINE));
    if (!vus.size) { compter(tries); vus.forEach((v) => { v.n = 1; }); }
    const siennes = modeles.length ? [] : (Array.isArray(routines) ? routines : []).filter((r) => r?.id && String(r.label || "").trim() && r.exercises?.length), modele = dernierModele(modeles, logs);
    const seances = [...vus.values()].sort((a, b) => b.n - a.n).slice(0, siennes.length || modele ? TUILES - 1 : TUILES)
      .map(({ l }) => ({ sport: l.sport, nom: titre(l, nomCourt), detail: resume(l), log: cle(l), routine: "" }));
    return [...seances, ...(modele ? [{ sport: sportDuModele(modele), nom: modele.title, detail: direModele(modele.structure), log: "", routine: "", modele: modele.id }] : []), ...siennes.slice(0, TUILES - seances.length).map((r) => ({ sport: sportDesRoutines(), nom: String(r.label).trim(), detail: texte("nouvelle.exercices", { n: r.exercises.length }), log: "", routine: String(r.id) }))];
  }

  /* ---------- Les modèles (N2) ----------
     Derrière un drapeau fermé : sans lui, rien de ce qui suit ne se voit ni ne se charge. */
  const vraies = (s) => (Array.isArray(s?.parts) ? s.parts : []).filter((p) => p?.sport !== "transition");
  const sportDuModele = (m) => vraies(m.structure)[0]?.sport;
  /** « 6 × 400 m », « 8 × 30 s » : un effort répété. */
  function direEffort(b) {
    const { m, s } = b?.sets?.[0]?.plan || b?.sets?.[0]?.done || {}, F = root.TitanFormat;
    return `${b.sets.length} × ${m >= 1000 ? F.distance(m / 1000) : m ? `${m} m` : s % 60 === 0 ? `${s / 60} min` : s > 60 ? `${Math.floor(s / 60)} min ${s % 60}` : `${s} s`}`;
  }
  /** « 8 km, 45 min » ; « 8 à 60 kg », « 45 s » : ce qui est prévu ou fait, sur une partie puis sur une série. */
  const direMesures = (v) => { const F = root.TitanFormat; return [v?.km ? F.distance(v.km) : v?.m ? `${F.number(v.m)} m` : "", v?.min ? (v.min < 1 ? F.duration(v.min) : F.clock(v.min)) : ""].filter(Boolean).join(", "); };
  const direSerie = (v) => { const F = root.TitanFormat; return !v ? "" : v.s ? `${v.s} s` : v.m ? `${F.number(v.m)} m` : v.reps ? (v.kg ? texte("modeles.aCharge", { n: v.reps, kg: F.number(v.kg, 2) }) : String(v.reps)) : v.kg ? `${F.number(v.kg, 2)} kg` : ""; };
  /** « 5 exercices », « 8 km, 45 min », « Natation, Vélo » : un modèle en une ligne. */
  function direModele(structure) {
    const parties = vraies(structure), p = parties[0], blocs = p?.blocks || [];
    if (parties.length > 1) return [...new Set(parties.map((x) => nomCourt(x.sport)))].join(", ");
    const n = blocs.filter((b) => b.kind !== "effort").length, prevu = direMesures(p?.plan);
    return n ? texte("nouvelle.exercices", { n }) : prevu || (blocs[0] ? direEffort(blocs[0]) : "");
  }
  /** Le dernier modèle utilisé, sinon le premier de la liste. */
  function dernierModele(modeles, logs) {
    const id = modeles.length ? parDate(logs).map((l) => l.details?.structure?.from).find((x) => x && modeles.some((m) => m.id === x)) : "";
    return modeles.find((m) => m.id === id) || modeles[0] || null;
  }
  /** La copie de l'appareil (js/app/bibliotheque.js), lue sans rien charger de plus. */
  function modelesGardes() {
    try {
      const v = JSON.parse(localStorage.getItem(`titan_library_v1:${compte() || "unassigned"}`) || "null");
      return (Array.isArray(v?.templates) ? v.templates : []).filter((m) => m?.id && String(m.title || "").trim() && connu(sportDuModele(m)));
    } catch { return []; }
  }
  /** La séance prévue aujourd'hui et pas encore faite, ou null. */
  function prevueDuJour({ schedule, logs = [], pauses = [], now = new Date() } = {}) {
    if (!schedule || !root.TitanWeekPlan || !root.TitanPrevision || !root.TitanProchaine) return null;
    const today = root.TitanFormat.dateKey(now);
    let zone = null;
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* le jour de l'appareil suffit */ }
    const p = root.TitanProchaine.avenir(schedule, logs, { today, zone, pauses }).find((x) => x.jour === today && connu(x.sport));
    return p ? { sport: p.sport, minutes: p.minutes || null, km: p.km || null, note: p.note || "" } : null;
  }
  const direPrevue = (p) => [texte("modeles.prevue"), p.km ? root.TitanFormat.distance(p.km) : p.minutes ? root.TitanFormat.duration(p.minutes) : ""].filter(Boolean).join(", ");
  const sportDesRoutines = () => (connu("muscu_gym") ? "muscu_gym" : "muscu_builder");

  /** Huit sports : les favoris, ceux du journal, puis les plus courants. */
  const huitSports = ({ favoris = [], logs = [] } = {}) =>
    [...new Set([...(favoris || []), ...parDate(logs).map((l) => l.sport), ...S().POPULAR])].filter(connu).slice(0, HUIT);

  /** Ce qui attend sur cet appareil, toujours en premier : une séance en cours, une saisie commencée, un envoi. */
  function enAttente({ sortie = null, direct = null, brouillon = null, file = [] } = {}) {
    const rangs = [], ligne = (titre, sport, href, attrs) => rangs.push(UI.rangee({ visuel: visuel(sport), titre: texte(titre), detail: S().label(sport), href, attrs }));
    if (sortie && connu(sortie.sport)) ligne(`nouvelle.attente.${sortie.status}`, sortie.sport, `/sortie?sport=${encodeURIComponent(sortie.sport)}`, { "data-attend": "sortie" });
    if (direct && connu(direct.sport)) ligne(`nouvelle.attente.${["paused", "ended"].includes(direct.statut) ? direct.statut : "running"}`, direct.sport, "/seance-live", { "data-attend": "direct" });
    if (brouillon && connu(brouillon.sport)) ligne("nouvelle.attente.brouillon", brouillon.sport, adresse(brouillon.sport), { "data-attend": "brouillon" });
    const refus = file.filter((i) => i.status === "error").length;
    if (file.length) rangs.push(UI.rangee({ visuel: `<span class="sp">${UI.icone(refus ? "alert" : "cloudUp")}</span>`, titre: texte(`nouvelle.attente.${refus ? "corriger" : "envoyer"}`, { n: refus || file.length }), detail: texte(`nouvelle.attente.${refus ? "corrigerTexte" : "envoyerTexte"}`), href: "/journal#attente", attrs: { "data-attend": refus ? "refus" : "envoi" } }));
    return rangs.join("");
  }

  /** Les fichiers de montre. Un téléphone Android ne connaît pas les noms « .fit » et « .tcx » : les genres génériques les laissent choisir. */
  const FICHIERS = ".gpx,.tcx,.fit,application/gpx+xml,application/vnd.garmin.tcx+xml,application/vnd.ant.fit,application/octet-stream,application/xml,text/xml";
  const fichier = (classe, libelle) => `<label class="${classe}">${UI.icone("upload")}<span>${ecrire(texte(libelle))}</span><input type="file" class="hors-ecran" accept="${FICHIERS}" data-fichier aria-label="${esc(texte("nouvelle.importerTitre"))}"></label>`;

  /** Le contenu de la feuille et de la page. importer : l'import est ouvert à ce compte (drapeau screens.activityhub). */
  function contenu({ logs = [], routines = [], favoris = [], attente = {}, importer = false, modeles = null, prevue = null, now = Date.now() } = {}) {
    const refaire = aRefaire({ logs, routines, modeles: modeles || [], now }), attend = `${enAttente(attente)}${prevue ? UI.rangee({ visuel: visuel(prevue.sport), titre: prevue.note || S().label(prevue.sport), detail: direPrevue(prevue), href: adresse(prevue.sport), attrs: { "data-prevue": JSON.stringify(prevue) } }) : ""}`;
    return `${attend ? `<div class="nouvelle-attente">${attend}</div>` : ""}
      ${refaire.length ? `<h3 class="t-section titre-refaire">${ecrire(texte("nouvelle.refaire"))}</h3><ul class="refaire">${refaire.map((r) => `<li><a href="${esc(adresse(r.sport))}"${UI.attributs(r.modele ? { "data-modele": r.modele } : r.routine ? { "data-routine": r.routine } : { "data-refaire": r.log })}>${visuel(r.sport)}<span><span class="t-ligne">${ecrire(r.nom)}</span><span class="t-secondaire">${ecrire(r.detail)}</span></span></a></li>`).join("")}</ul>` : ""}
      <h3 class="hors-ecran">${ecrire(texte("nouvelle.sports"))}</h3>
      <ul class="grille4">${huitSports({ favoris, logs }).map((id) => `<li><a href="${esc(adresse(id))}" data-sport="${esc(id)}">${visuel(id, true)}<span class="t-etiquette">${ecrire(nomCourt(id))}</span></a></li>`).join("")}</ul>
      <div class="duo">${UI.bouton({ libelle: texte("nouvelle.tous"), genre: "second", icone: "search", attrs: { "data-tous": true, "aria-haspopup": "dialog", "aria-label": texte("nouvelle.tousTitre") } })}${importer ? fichier("bt c", "nouvelle.importer") : ""}</div>${modeles ? UI.rangee({ visuel: `<span class="sp">${UI.icone("layers")}</span>`, titre: texte("modeles.titre"), complement: modeles.length ? String(modeles.length) : "", href: "/training?vue=modeles", attrs: { "data-mes-modeles": true } }) : ""}
      <p class="t-secondaire" role="status" data-etat></p>`;
  }

  /* ---------- Tous les sports ---------- */
  const plier = (t) => String(t).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const recevable = (distance) => (s) => !distance || S().formOf(s.id) === "distance";
  /** Sans recherche, tous de A à Z ; sinon les réponses de la recherche. Un nom trouvé par un autre mot le montre (« footing »).
      autre : la séance s'enregistre, un sport absent du catalogue a donc sa place. Le mot tapé part avec, dans la note. */
  function resultats(demande, { distance = false, autre = false } = {}) {
    const q = String(demande || "").trim(), ok = recevable(distance);
    const rang = (id, detail = "") => `<li>${UI.rangee({ visuel: visuel(id), titre: S().label(id), detail, href: adresse(id), chevron: false, attrs: { "data-sport": id } })}</li>`;
    if (!q) {
      const lettres = new Map();
      for (const s of S().all().filter(ok).sort((a, b) => S().label(a.id).localeCompare(S().label(b.id), "fr"))) {
        const l = plier(S().label(s.id)).charAt(0).toUpperCase();
        lettres.set(l, [...(lettres.get(l) || []), s.id]);
      }
      return [...lettres].map(([l, ids]) => `<section><h3 class="t-etiquette lettre">${ecrire(l)}</h3><ul>${ids.map((id) => rang(id)).join("")}</ul></section>`).join("");
    }
    const trouves = S().search(q, { limit: 40 }).filter(ok);
    const etat = (t) => `<p class="t-secondaire" role="status">${ecrire(t)}</p>`;
    const sinon = autre && !distance && (!trouves.length || trouves[0].approximate)
      ? `<ul>${`<li>${UI.rangee({ visuel: visuel(S().OTHER), titre: S().label(S().OTHER), detail: texte("nouvelle.autreSport", { mot: q }), href: `${adresse(S().OTHER)}&note=${encodeURIComponent(q)}`, chevron: false, attrs: { "data-sport": S().OTHER, "data-autre": q } })}</li>`}</ul>` : "";
    if (!trouves.length) return `${etat(texte("nouvelle.aucun"))}${sinon}`;
    // Un nom écrit avec ou sans trait d'union reste le même nom : « krav maga » ne se répète pas sous « Krav-maga ».
    const cherche = S().norm(q), dedans = (t) => S().norm(t).includes(cherche);
    return `${etat(trouves[0].approximate ? texte("nouvelle.proches") : texte("nouvelle.trouves", { n: trouves.length }))}<ul>${trouves.map((r) =>
      rang(r.id, dedans(S().label(r.id)) ? "" : (S().aliasesOf(r.id) || []).find(dedans) || "")).join("")}</ul>${sinon}`;
  }

  /** La recherche plein écran. choisir(sport, mot) : la page garde la main ; sans elle, chaque ligne est un lien. Le mot n'accompagne que
      « Autre sport ». phrase : pourquoi la liste s'ouvre, quand ce n'est pas la personne qui l'a demandée. */
  function tous({ choisir = null, distance = false, autre = false, phrase = "" } = {}) {
    const d = UI.feuille({ titre: texte("nouvelle.tousTitre"), espace: "seance", contenu: `${phrase ? `<p class="recherche-phrase" id="sport-phrase">${ecrire(phrase)}</p>` : ""}<div class="recherche">${UI.icone("search")}<input type="search" id="sport-q" data-recherche autofocus autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="${esc(texte("nouvelle.chercher"))}" aria-label="${esc(texte("nouvelle.chercher"))}"${phrase ? ' aria-describedby="sport-phrase"' : ""}></div><div class="sports" data-resultats>${resultats("", { distance })}</div>` });
    d.classList.add("titan", "pleine");
    const champ = d.querySelector("[data-recherche]"), liste = d.querySelector("[data-resultats]");
    const liens = () => [...liste.querySelectorAll("a[data-sport]")];
    champ.focus();
    champ.addEventListener("input", () => { liste.innerHTML = resultats(champ.value, { distance, autre }); d.scrollTop = 0; });
    d.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      const tousLiens = liens(), i = tousLiens.indexOf(document.activeElement);
      if (e.key === "Enter" && e.target === champ) { e.preventDefault(); if (champ.value.trim()) tousLiens.find((l) => !l.hasAttribute("data-autre"))?.click(); }
      else if (e.key === "ArrowDown" && (e.target === champ || i >= 0)) { e.preventDefault(); tousLiens[Math.min(i + 1, tousLiens.length - 1)]?.focus(); }
      else if (e.key === "ArrowUp" && i >= 0) { e.preventDefault(); (i ? tousLiens[i - 1] : champ).focus(); }
      else if (e.key === "Escape" && e.target === champ && champ.value) { e.preventDefault(); champ.value = ""; champ.dispatchEvent(new Event("input", { bubbles: true })); }
    });
    if (choisir) d.addEventListener("click", (e) => {
      const lien = clicSimple(e) && e.target.closest("a[data-sport]");
      if (!lien) return;
      e.preventDefault();
      d.close();
      choisir(lien.dataset.sport, lien.dataset.autre || "");
    });
    return d;
  }
  const clicSimple = (e) => e.target instanceof Element && !e.defaultPrevented && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

  /* ---------- Un fichier ----------
     Le sport écrit par la montre ou l'application (js/core/activity-file.js) ; sinon le dernier sport de distance. */
  const lecteur = () => root.TitanActivityFile || (typeof require === "function" ? require("../core/activity-file.js") : null);
  /** partie : ce que le lecteur a trouvé (js/core/activity-file.js). Sans elle, le mot du sport se cherche dans le texte du GPX. */
  function sportDuFichier(gpx, { logs = [], partie = null } = {}) {
    if (connu(partie?.sport)) return partie.sport;
    const dit = partie ? partie.mot || "" : lecteur().motDuGpx(gpx), mot = plier(dit).trim().replace(/[\s-]+/g, "_");
    const distance = (id) => connu(id) && S().formOf(id) === "distance";
    const trouve = lecteur().sportDuMot(dit) || (distance(mot) ? mot : "");
    return distance(trouve) ? trouve : parDate(logs).find((l) => distance(l.sport))?.sport || "running";
  }

  /* D'une autre page, le fichier choisi attend dans le navigateur le temps d'ouvrir la saisie. Il n'y reste pas : la saisie le retire en
     le lisant, un changement de compte l'efface, et il ne vaut que cinq minutes et pour ce compte. Un fichier partagé avec TITAN arrive au
     même endroit (sw.js) ; il ne connaît pas encore de compte. */
  const BASE = "titan_import_v1", RAYON = "fichier", VALABLE = 5 * 60000;
  const ouvrirBase = () => new Promise((ok, non) => {
    const r = indexedDB.open(BASE, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(RAYON);
    r.onsuccess = () => ok(r.result);
    r.onerror = r.onblocked = () => non(r.error || new Error("base"));
  });
  async function rayon(mode, faire) {
    const base = await ouvrirBase();
    try {
      return await new Promise((ok, non) => {
        const t = base.transaction(RAYON, mode), r = faire(t.objectStore(RAYON));
        t.oncomplete = () => ok(r?.result);
        t.onerror = t.onabort = () => non(t.error || new Error("base"));
      });
    } finally { base.close(); }
  }
  const compte = () => root.state?.user?.id || "";
  const deposer = (f) => rayon("readwrite", (r) => r.put({ compte: compte(), a: Date.now(), nom: f.name, f }, 1));
  async function reprendre() {
    try {
      const v = await rayon("readwrite", (r) => { const lu = r.get(1); r.delete(1); return lu; });
      return v && (v.partage || v.compte === compte()) && Date.now() - v.a < VALABLE && v.f instanceof Blob ? new File([v.f], v.nom || "import.gpx", { type: v.f.type }) : null;
    } catch { return null; }
  }

  /* ---------- Ce qui se charge à la demande (N2) ---------- */
  const structuree = () => root.titanFlags?.enabled?.("screens.structure", false) === true;
  const MODELES = { TitanStructure: "/js/core/structure.js?v=1", TitanModeles: "/js/core/modeles.js?v=1", TitanBibliotheque: "/js/app/bibliotheque.js?v=1", TitanSaisieStructure: "/js/app/seance-structure.js?v=1", TitanChoixExercice: "/js/app/choix-exercice.js?v=1", TitanMesModeles: "/js/app/modeles.js?v=1" };
  const PLANNING = { TitanWeekPlan: "/js/core/week-plan.js?v=1", TitanPrevision: "/js/core/prevision.js?v=1", TitanProchaine: "/js/core/prochaine.js?v=1" };
  const enRoute = new Map();
  /** Les fichiers qui manquent, dans l'ordre. Un échec s'oublie : le prochain geste réessaie. */
  const charger = (fichiers) => Promise.all(Object.entries(fichiers).map(([nom, src]) => {
    if (root[nom]) return null;
    if (!enRoute.has(src)) enRoute.set(src, new Promise((ok, non) => {
      const s = document.createElement("script");
      s.src = src; s.async = false;
      s.onload = () => ok(null);
      s.onerror = () => { s.remove(); enRoute.delete(src); non(new Error("fichier")); };
      document.head.append(s);
    }));
    return enRoute.get(src);
  }));
  const FEUILLE = "/css/titan/modeles.css?v=1";
  /** Une feuille de style à la demande : celle des modèles, ou une autre. Sans elle, l'écran reste lisible : un échec ne bloque rien. */
  const style = (feuille = FEUILLE) => new Promise((ok) => {
    const la = [...document.querySelectorAll("link[rel=stylesheet]")].some((l) => (l.getAttribute("href") || "").split("?")[0] === feuille.split("?")[0]);
    if (la) return ok(null);
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.href = feuille;
    l.onload = () => ok(null); l.onerror = () => { l.remove(); ok(null); };
    document.head.append(l);
  });
  const outils = () => Promise.all([charger(MODELES), style()]).then(() => { void root.TitanBibliotheque.accorder(); });
  const planning = () => (structuree() && Object.keys(root.state?.user?.schedule || {}).length ? charger(PLANNING) : Promise.resolve([]));

  /* ---------- La feuille ---------- */
  function directOuvert() {
    try {
      const v = JSON.parse(localStorage.getItem(`titan_live_v1:${compte() || "unassigned"}`) || "null"), s = v?.state;
      return s?.v === 1 && Date.now() - Number(v.savedAt) <= 2 * 86400000 && connu(s.sport) ? { sport: s.sport, statut: s.status } : null;
    } catch { return null; }
  }
  /** Ce que la page sait déjà du compte. */
  const etat = () => ({
    logs: root.TitanProgress.activeLogs(root.state?.history || []),
    routines: root.state?.user?.gymRoutines || [], favoris: root.state?.user?.favoriteSports || [],
    importer: root.titanFlags?.enabled?.("screens.activityhub", false) === true,
    ...(structuree() ? { modeles: modelesGardes(), prevue: prevueDuJour({ schedule: root.state?.user?.schedule, logs: root.TitanProgress.activeLogs(root.state?.history || []), pauses: root.TitanData?.cadenceSettings?.().pauses }) } : {}),
    attente: { sortie: root.TitanData?.outing?.() || null, direct: directOuvert(), brouillon: root.TitanData?.sessionDraft?.() || null, file: root.TitanQueue?.list?.() || [] },
  });

  /** Les gestes du contenu. actions : ce que la page de saisie fait elle-même ; sans elles, le lien ou le fichier mène à la saisie. */
  function brancher(zone, actions = {}) {
    zone.addEventListener("click", (e) => {
      if (!clicSimple(e)) return;
      if (e.target.closest("[data-tous]")) { tous({ choisir: actions.choisir || null, autre: true }); return; }
      const mes = e.target.closest("a[data-mes-modeles]"), choisi = e.target.closest("a[data-modele], a[data-prevue]");
      if (mes) { if (actions.modeles) { e.preventDefault(); actions.modeles(); } return; }
      if (choisi) {
        const { modele } = choisi.dataset, prevue = choisi.dataset.prevue ? JSON.parse(choisi.dataset.prevue) : null;
        if (modele ? actions.modele : actions.prevue) { e.preventDefault(); return modele ? actions.modele(modele) : actions.prevue(prevue); }
        try { sessionStorage.setItem("titan_duplicate_session", JSON.stringify({ ownerId: compte(), modele: modele || null, prevue })); } catch { /* la saisie s'ouvre sur ce sport */ }
        return;
      }
      const lien = e.target.closest("a[data-sport], a[data-refaire], a[data-routine]");
      if (!lien) return;
      const { sport, refaire, routine } = lien.dataset;
      const faire = sport ? actions.choisir : refaire ? actions.refaire : actions.routine;
      if (faire) { e.preventDefault(); faire(sport || refaire || routine); return; }
      // Sur une autre page : la séance ou la routine choisie attend la page de saisie, comme « Refaire » du journal.
      const log = refaire ? (root.state?.history || []).find((l) => cle(l) === refaire) : null;
      try { if (!sport) sessionStorage.setItem("titan_duplicate_session", JSON.stringify({ ownerId: compte(), log, routine: routine || null, replaces: null })); } catch { /* la saisie s'ouvre vide */ }
    });
    zone.addEventListener("change", async (e) => {
      if (!(e.target instanceof HTMLInputElement) || !e.target.matches("[data-fichier]")) return;
      const f = e.target.files?.[0];
      e.target.value = "";
      if (!f) return;
      if (actions.fichier) { actions.fichier(f); return; }
      const dire = zone.querySelector("[data-etat]");
      if (dire) dire.textContent = texte("nouvelle.lecture");
      try { await deposer(f); } catch { /* sans place dans le navigateur, la page de saisie redemande le fichier */ }
      UI.quitter(() => location.assign("/training?mode=import"));
    });
  }

  let ouverte = null;
  const prete = () => Boolean(root.state?.user && root.TitanSports && root.TitanProgress && root.TitanFormat && UI.feuille && !root.titanAccountTransition?.active);
  function ouvrir() {
    if (ouverte?.open) return ouverte;
    if (!prete()) { location.assign("/training"); return null; }
    S().ensure();
    const d = UI.feuille({ titre: texte("nouvelle.titre"), espace: "seance", contenu: contenu(etat()), surFermeture: () => { if (ouverte === d) ouverte = null; } });
    d.classList.add("titan", "nouvelle");
    brancher(d);
    ouverte = d;
    // La séance prévue se lit avec le Planning : s'il n'était pas encore chargé, elle rejoint la feuille, sauf si on y est déjà au clavier.
    if (structuree() && !root.TitanProchaine) planning().then(() => { const corps = d.querySelector(".feuille-corps"), vus = etat(); if (d.open && vus.prevue && !corps.contains(document.activeElement)) corps.innerHTML = contenu(vus); }, () => { /* hors ligne : la feuille reste sans elle */ });
    return d;
  }

  const api = { FICHIERS, titre, direModele, direEffort, direMesures, direSerie, prevueDuJour, structuree, charger, style, outils, planning, aRefaire, huitSports, enAttente, contenu, resultats, sportDuFichier, resume, nomCourt, fichier, etat, brancher, tous, ouvrir, deposer, reprendre };
  root.TitanNouvelle = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* Le bouton central, le rail, la colonne et tout lien vers « /training » sans sport ouvrent la feuille. Une séance commencée ne se quitte pas. */
  const enSeance = () => ["/training", "/seance-live", "/sortie"].includes(location.pathname.replace(/\.html$/, ""));
  document.addEventListener("click", (e) => {
    const lien = clicSimple(e) && e.target.closest('a[href="/training"]');
    if (lien && !lien.target && !enSeance() && prete()) { e.preventDefault(); ouvrir(); }
  });
  root.addEventListener("titan:flags-updated", () => { if (structuree() && !root.TitanProchaine) (root.requestIdleCallback || setTimeout)(() => planning().catch(() => { /* la feuille réessaiera */ })); });
  root.addEventListener("titan:account-changing", () => { ouverte?.close(); rayon("readwrite", (r) => r.delete(1)).catch(() => {}); });
})(typeof window === "undefined" ? globalThis : window);
