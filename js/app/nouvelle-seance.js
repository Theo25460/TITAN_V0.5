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
  function aRefaire({ logs = [], routines = [], now = Date.now() } = {}) {
    const tries = parDate(logs), vus = new Map();
    const compter = (liste) => { for (const l of liste) { const v = vus.get(l.sport); if (v) v.n++; else vus.set(l.sport, { l, n: 1 }); } };
    compter(tries.filter((l) => now - Date.parse(l.date) <= SEMAINES * SEMAINE));
    if (!vus.size) { compter(tries); vus.forEach((v) => { v.n = 1; }); }
    const siennes = (Array.isArray(routines) ? routines : []).filter((r) => r?.id && String(r.label || "").trim() && r.exercises?.length);
    const seances = [...vus.values()].sort((a, b) => b.n - a.n).slice(0, siennes.length ? TUILES - 1 : TUILES)
      .map(({ l }) => ({ sport: l.sport, nom: nomCourt(l.sport), detail: resume(l), log: cle(l), routine: "" }));
    return [...seances, ...siennes.slice(0, TUILES - seances.length).map((r) => ({ sport: sportDesRoutines(), nom: String(r.label).trim(), detail: texte("nouvelle.exercices", { n: r.exercises.length }), log: "", routine: String(r.id) }))];
  }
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

  const fichier = (classe, libelle) => `<label class="${classe}">${UI.icone("upload")}<span>${ecrire(texte(libelle))}</span><input type="file" class="hors-ecran" accept=".gpx,application/gpx+xml" data-fichier aria-label="${esc(texte("nouvelle.importerTitre"))}"></label>`;

  /** Le contenu de la feuille et de la page. importer : l'import est ouvert à ce compte (drapeau screens.activityhub). */
  function contenu({ logs = [], routines = [], favoris = [], attente = {}, importer = false, now = Date.now() } = {}) {
    const refaire = aRefaire({ logs, routines, now }), attend = enAttente(attente);
    return `${attend ? `<div class="nouvelle-attente">${attend}</div>` : ""}
      ${refaire.length ? `<h3 class="hors-ecran">${ecrire(texte("nouvelle.refaire"))}</h3><ul class="refaire">${refaire.map((r) => `<li><a href="${esc(adresse(r.sport))}"${UI.attributs(r.routine ? { "data-routine": r.routine } : { "data-refaire": r.log })}>${visuel(r.sport)}<span><span class="t-ligne">${ecrire(r.nom)}</span><span class="t-secondaire">${ecrire(r.detail)}</span></span></a></li>`).join("")}</ul>` : ""}
      <h3 class="hors-ecran">${ecrire(texte("nouvelle.sports"))}</h3>
      <ul class="grille4">${huitSports({ favoris, logs }).map((id) => `<li><a href="${esc(adresse(id))}" data-sport="${esc(id)}">${visuel(id, true)}<span class="t-etiquette">${ecrire(nomCourt(id))}</span></a></li>`).join("")}</ul>
      <div class="duo">${UI.bouton({ libelle: texte("nouvelle.tous"), genre: "second", icone: "search", attrs: { "data-tous": true, "aria-haspopup": "dialog", "aria-label": texte("nouvelle.tousTitre") } })}${importer ? fichier("bt c", "nouvelle.importer") : ""}</div>
      <p class="t-secondaire" role="status" data-etat></p>`;
  }

  /* ---------- Tous les sports ---------- */
  const plier = (t) => String(t).normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const recevable = (distance) => (s) => !distance || S().formOf(s.id) === "distance";
  /** Sans recherche, tous de A à Z ; sinon les réponses de la recherche. Un nom trouvé par un autre mot le montre (« footing »). */
  function resultats(demande, { distance = false } = {}) {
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
    if (!trouves.length) return etat(texte("nouvelle.aucun"));
    const cherche = plier(q);
    return `${etat(trouves[0].approximate ? texte("nouvelle.proches") : texte("nouvelle.trouves", { n: trouves.length }))}<ul>${trouves.map((r) =>
      rang(r.id, plier(S().label(r.id)).includes(cherche) ? "" : (S().aliasesOf(r.id) || []).find((a) => plier(a).includes(cherche)) || "")).join("")}</ul>`;
  }

  /** La recherche plein écran. choisir(sport) : la page garde la main ; sans elle, chaque ligne est un lien. */
  function tous({ choisir = null, distance = false } = {}) {
    const d = UI.feuille({ titre: texte("nouvelle.tousTitre"), espace: "seance", contenu: `<div class="recherche">${UI.icone("search")}<input type="search" id="sport-q" data-recherche autofocus autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder="${esc(texte("nouvelle.chercher"))}" aria-label="${esc(texte("nouvelle.chercher"))}"></div><div class="sports" data-resultats>${resultats("", { distance })}</div>` });
    d.classList.add("titan", "pleine");
    const champ = d.querySelector("[data-recherche]"), liste = d.querySelector("[data-resultats]");
    const liens = () => [...liste.querySelectorAll("a[data-sport]")];
    champ.focus();
    champ.addEventListener("input", () => { liste.innerHTML = resultats(champ.value, { distance }); d.scrollTop = 0; });
    d.addEventListener("keydown", (e) => {
      if (e.isComposing) return;
      const tousLiens = liens(), i = tousLiens.indexOf(document.activeElement);
      if (e.key === "Enter" && e.target === champ) { e.preventDefault(); if (champ.value.trim()) tousLiens[0]?.click(); }
      else if (e.key === "ArrowDown" && (e.target === champ || i >= 0)) { e.preventDefault(); tousLiens[Math.min(i + 1, tousLiens.length - 1)]?.focus(); }
      else if (e.key === "ArrowUp" && i >= 0) { e.preventDefault(); (i ? tousLiens[i - 1] : champ).focus(); }
      else if (e.key === "Escape" && e.target === champ && champ.value) { e.preventDefault(); champ.value = ""; champ.dispatchEvent(new Event("input", { bubbles: true })); }
    });
    if (choisir) d.addEventListener("click", (e) => {
      const lien = clicSimple(e) && e.target.closest("a[data-sport]");
      if (!lien) return;
      e.preventDefault();
      d.close();
      choisir(lien.dataset.sport);
    });
    return d;
  }
  const clicSimple = (e) => e.target instanceof Element && !e.defaultPrevented && !e.button && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

  /* ---------- Un fichier ----------
     Le sport écrit par la montre ou l'application (« running », « Ride », et les nombres de Strava) ; sinon le dernier sport de distance. */
  const TYPES = [[/^(9|run|running|street_running|road_running|course.*|jogging)$/, "running"], [/^(trail|trail_run|trail_running)$/, "trail"], [/^(1|ride|biking|cycling|bike|road_biking|road_cycling|cyclisme|velo)$/, "cycling"],
    [/^(gravel|gravel_ride|gravel_cycling)$/, "gravel"], [/^(mtb|mountain_bike.*|mountain_biking|vtt)$/, "mountain_bike"], [/^(4|hike|hiking|randonnee)$/, "hiking"], [/^(10|walk|walking|marche)$/, "walking"], [/^(kayak|kayaking)$/, "kayak"],
    [/^(nordic_walking|nordic_walk)$/, "nordic_walk"], [/^(backcountry_ski|ski_touring)$/, "ski_touring"], [/^(nordic_ski|cross_country_skiing)$/, "cross_country_skiing"], [/^(rowing)$/, "rowing"], [/^(snowshoe|snowshoeing)$/, "snowshoeing"]];
  function sportDuFichier(gpx, { logs = [] } = {}) {
    const dit = /<type>\s*(?:<!\[CDATA\[)?([^<\]]{1,60})/i.exec(String(gpx || ""))?.[1] || "";
    const mot = plier(dit).trim().replace(/[\s-]+/g, "_");
    const distance = (id) => connu(id) && S().formOf(id) === "distance";
    const trouve = TYPES.find(([forme]) => forme.test(mot))?.[1] || (distance(mot) ? mot : "");
    return distance(trouve) ? trouve : parDate(logs).find((l) => distance(l.sport))?.sport || "running";
  }

  /* D'une autre page, le fichier choisi attend dans le navigateur le temps d'ouvrir la saisie. Il n'y reste pas : la saisie le retire en
     le lisant, un changement de compte l'efface, et il ne vaut que cinq minutes et pour ce compte. */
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
      return v && v.compte === compte() && Date.now() - v.a < VALABLE && v.f instanceof Blob ? new File([v.f], v.nom || "import.gpx", { type: v.f.type }) : null;
    } catch { return null; }
  }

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
    attente: { sortie: root.TitanData?.outing?.() || null, direct: directOuvert(), brouillon: root.TitanData?.sessionDraft?.() || null, file: root.TitanQueue?.list?.() || [] },
  });

  /** Les gestes du contenu. actions : ce que la page de saisie fait elle-même ; sans elles, le lien ou le fichier mène à la saisie. */
  function brancher(zone, actions = {}) {
    zone.addEventListener("click", (e) => {
      if (!clicSimple(e)) return;
      if (e.target.closest("[data-tous]")) { tous({ choisir: actions.choisir || null }); return; }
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
    return d;
  }

  const api = { aRefaire, huitSports, enAttente, contenu, resultats, sportDuFichier, resume, nomCourt, fichier, etat, brancher, tous, ouvrir, deposer, reprendre };
  root.TitanNouvelle = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* Le bouton central, le rail, la colonne et tout lien vers « /training » sans sport ouvrent la feuille. Une séance commencée ne se quitte pas. */
  const enSeance = () => ["/training", "/seance-live", "/sortie"].includes(location.pathname.replace(/\.html$/, ""));
  document.addEventListener("click", (e) => {
    const lien = clicSimple(e) && e.target.closest('a[href="/training"]');
    if (lien && !lien.target && !enSeance() && prete()) { e.preventDefault(); ouvrir(); }
  });
  root.addEventListener("titan:account-changing", () => { ouverte?.close(); rayon("readwrite", (r) => r.delete(1)).catch(() => {}); });
})(typeof window === "undefined" ? globalThis : window);
