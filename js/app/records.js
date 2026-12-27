/* TITAN · Progrès, Records (HUMAN DESIGN III, lot L3 : PRO-24 à PRO-28). Un sport à la fois : le dernier record en grand, puis chaque
   marque avec son gain et sa date ; un toucher ouvre son histoire. Les marques viennent de js/core/reponses.js, qui lit
   TitanInsights.records ; les mots, de js/app/progres.js. Au téléphone, une marque est une page ; sur un ordinateur, un panneau. */
(function (root) {
  "use strict";
  const UI = root.TitanUI, V = root.TitanProgres, R = root.TitanReponses, M = V.marque;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`progres.${cle}`, v);
  const SP = () => root.TitanSports, X = () => root.TitanSessions;
  const page = document.getElementById("contenu"), zone = document.getElementById("records");
  const large = root.matchMedia("(min-width: 1100px)");
  const logs = () => root.state?.history || [];

  /* ---------- À qui sont ces marques ---------- */
  const contexte = () => ({ compte: root.state?.user?.id || "", client: root.titanClient, epoque: root.titanAccountTransition?.epoch });
  const encore = (c) => { const ici = contexte(); return Boolean(c && ici.compte) && c.compte === ici.compte && c.client === ici.client && c.epoque === ici.epoque && !root.titanAccountTransition?.active; };
  /** @type {any} */
  let vu = null, montree = null;
  /** Entre deux comptes, puis jusqu'à l'arrivée de ses séances : rien. */
  let attend = false;
  /** Ce que la page montre déjà n'est pas réécrit : la ligne sous le doigt reste la même quand le carnet donne une nouvelle. */
  let ecrit = "";
  function poser(html) { if (html !== ecrit) zone.innerHTML = ecrit = html; }
  function effacer() {
    attend = true; vu = null; montree = null; filtre = null;
    for (const d of [...document.querySelectorAll("dialog[open]")].reverse()) /** @type {HTMLDialogElement} */ (d).close();
    outils();
    if (zone) { poser(UI.ouverture(zone)); zone.setAttribute("aria-busy", "true"); }
  }

  /* ---------- Le sport, partagé avec les Statistiques et les Séances ---------- */
  let filtre = null, premiere = true;
  const question = () => new URLSearchParams(location.search);
  const demandee = () => question().get("record") || "";
  /** Une marque demandée par son adresse vient avec son sport. « Tous les sports » n'a pas de sens ici : sans choix, le plus pratiqué. */
  function lire() {
    const q = question();
    if (!filtre || (q.has("record") && q.has("sport"))) filtre = V.lireFiltre(contexte().compte, premiere || q.has("record") ? location.search : "");
    // Ouvrir une marque n'est pas choisir un sport : le filtre gardé ne bouge pas.
    if (premiere && q.has("sport") && !q.has("record")) {
      filtre = V.garderFiltre(contexte().compte, filtre);
      history.replaceState(history.state, "", location.pathname);
    }
    premiere = false;
    return filtre.sport || R.sports(logs())[0]?.sport || "";
  }
  async function choisirSport() {
    const choix = await UI.choisir({ titre: T("choisirSport"), actif: lire(), options: V.optionsSport(logs()).filter((o) => o.id) });
    if (choix && encore(vu)) {
      filtre = V.garderFiltre(vu.compte, { sport: choix });
      history.replaceState(history.state, "", location.pathname);
      rendre();
    }
    /** @type {HTMLElement | null} */ (zone.querySelector("[data-filtre]"))?.focus({ preventScroll: true });
  }

  /* ---------- L'écran ---------- */
  const adresse = (r) => `/records?sport=${encodeURIComponent(r.sport)}&record=${encodeURIComponent(r.id)}`;
  const couper = (ecrit) => /^(.*\d)(?: (\D+))?$/.exec(ecrit) || [ecrit, ecrit, ""];
  function dernier(r) {
    const { quand, phrase } = M.dernier(r, new Date()), ecrit = M.ecrire(r, r.valeur), [, nombre, unite] = couper(ecrit);
    return `<a class="bloc record pg-dernier" href="${esc(adresse(r))}" data-dernier data-record="${esc(r.id)}"${courant(r)}><span class="t-ligne">${ecrire(quand)}</span>${UI.chiffre({ valeur: nombre, unite, taille: ecrit.length > 8 ? "moyen" : "grand" })}<span class="t-texte">${ecrire(phrase)}</span></a>`;
  }
  /** Sans aucune marque : le socle du premier record, vide, avec ce qui le remplit, puis la place des suivantes. */
  function socle(sport) {
    const noms = ["5 km", "10 km", T("marque.distance"), T("marque.duree"), T("marque.denivele")];
    const suite = `<div class="a-venir" inert aria-hidden="true">${noms.map((n, k) => `<div class="lig"><span class="c"><span class="t-ligne">${ecrire(n)}</span></span><span class="d">${UI.trace([58, 66, 50, 62, 44][k], "n")}</span></div>`).join("")}</div>`;
    const depart = `<div class="bloc pg-socle"><span class="pg-coupe" aria-hidden="true">${UI.icone("trophy")}</span>${UI.vide({ phrase: T("marque.vide"), bouton: { libelle: T("noter"), seance: true, icone: "plus", href: sport ? `/training?sport=${encodeURIComponent(sport)}` : "/training" } })}</div>`;
    if (!large.matches) return depart + suite;
    // La courbe d'une marque ne fait que monter, par paliers.
    return `<div class="pg-a-venir"><div>${depart}${suite}</div><div class="a-venir pg-fiche-a-venir" inert aria-hidden="true">${UI.trace(34, "h")}<div class="pg-valeur">${UI.trace(26, "n")}</div>${UI.trace(44)}<svg class="pg-paliers" viewBox="0 0 320 130" preserveAspectRatio="none"><path d="M4 112H62L88 84H146L172 58H226L252 24H316"/></svg></div></div>`;
  }
  const courant = (r) => (large.matches && montree?.id === r.id ? ' aria-current="true"' : "");
  function ligne(r) {
    if (r.valeur === null) return UI.rangee({ titre: M.nom(r), detail: T("marque.aucune", { km: r.km }) });
    const [, nombre, unite] = couper(M.ecrire(r, r.valeur));
    return UI.rangee({ titre: M.nom(r), detail: M.quandEtGain(r, new Date()), valeur: nombre, unite, href: adresse(r), chevron: true, attrs: { "data-record": r.id, ...(courant(r) ? { "aria-current": "true" } : {}) } });
  }
  /** Une marque : sa valeur, sa courbe, puis chaque séance qui l'a fait tomber. */
  function marque(r) {
    const [, nombre, unite] = couper(M.ecrire(r, r.valeur)), detail = M.precision(r);
    const battus = r.suite.map((m, k) => {
      const gain = k && r.kind !== "climbing" ? Math.abs(m.points - r.suite[k - 1].points) : 0, [, n, u] = couper(M.ecrire(r, m.valeur));
      return UI.rangee({ titre: M.jourLong(m.date), detail: gain ? M.gain(r, gain) : "", valeur: n, unite: u, href: `/journal?session=${encodeURIComponent(X().idOf(m.log))}`, chevron: true, attrs: { "data-battu": true } });
    }).reverse().join("");
    return `<section class="pg-marque" data-marque="${esc(r.id)}" aria-label="${esc(M.nom(r))}">
      <h2 class="t-section">${ecrire(M.nom(r))}</h2>
      ${UI.chiffre({ valeur: nombre, unite, taille: "moyen" })}
      <p class="t-secondaire">${ecrire(M.quandEtGain(r, new Date(), M.jourLong))}</p>${detail ? `<p class="t-secondaire">${ecrire(detail)}</p>` : ""}
      ${M.histoire(r)}
      <h3 class="t-ligne">${ecrire(T("marque.suite"))}</h3><div>${battus}</div></section>`;
  }
  /** Partager est dans l'en-tête, pour la marque affichée. */
  function outils() {
    const o = page.querySelector("[data-outils]"), bouton = montree ? UI.boutonIcone({ icone: "share", nom: T("marque.partager"), attrs: { "data-partager": true, "aria-haspopup": "dialog" } }) : "";
    if (o && Boolean(o.innerHTML) !== Boolean(bouton)) o.innerHTML = bouton;
  }
  function rendre() {
    if (!zone || !root.state?.user) return;
    if (attend || root.titanAccountTransition?.active) return effacer();
    vu = contexte();
    const sport = lire(), id = demandee(), { liste, dernier: recent } = sport ? R.records(logs(), { sport }) : { liste: [], dernier: null };
    const marques = liste.filter((r) => r.valeur !== null), choisie = marques.find((r) => r.id === id) || null;
    const seule = Boolean(id) && !large.matches;
    montree = choisie || (seule ? null : recent || (large.matches ? marques[0] : null)) || null;
    const actif = document.activeElement, dedans = actif instanceof HTMLElement && zone.contains(actif) ? actif : null;
    const garde = dedans?.dataset.record ? `[data-record="${CSS.escape(dedans.dataset.record)}"]` : dedans?.dataset.filtre ? "[data-filtre]" : dedans ? "[data-marque] a" : "";
    V.entete(page, seule ? { vue: "marque", titre: T("marque.titre"), retour: "/records" } : null);
    outils();
    if (seule) poser(choisie ? marque(choisie) : `<p class="t-texte" data-disparu>${ecrire(T("marque.disparu"))}</p>`);
    else if (!marques.length) poser(`${V.couverture()}${sport ? V.etiquettes({ sport }, { periode: false }) : ""}${socle(sport)}`);
    else {
      const autres = liste.filter((r) => r.id !== recent?.id).map(ligne).join("");
      const vue = `${V.couverture()}${V.etiquettes({ sport }, { periode: false })}${recent ? dernier(recent) : ""}<div data-marques>${autres}</div>`;
      poser(large.matches ? `<div class="pg-deux"><div>${vue}</div><aside aria-label="${esc(T("marque.suite"))}">${marque(montree)}</aside></div>` : vue);
    }
    zone.setAttribute("aria-busy", "false");
    if (garde) /** @type {HTMLElement | null} */ (zone.querySelector(garde))?.focus({ preventScroll: true });
  }

  /* ---------- Partager la marque affichée ---------- */
  const cle = (r) => (r ? JSON.stringify([r.id, r.valeur, r.avant?.valeur, X().idOf(r.log), r.log.syncStatus]) : "");
  function partager() {
    const r = montree, c = vu, avant = r.avant ? M.ecrire(r, r.avant.valeur) : "", ecrit = M.ecrire(r, r.valeur), sport = SP().label(r.sport), nom = r.kind === "climbing" ? M.nom(r) : r.nom;
    const actuelle = () => encore(c) && cle(montree) === cle(r);
    const retour = () => { if (encore(c) && !document.querySelector("dialog[open]") && document.activeElement === document.body) /** @type {HTMLElement | null} */ (page.querySelector("[data-partager]"))?.focus({ preventScroll: true }); };
    const apres = (f) => { if (f?.open) f.addEventListener("close", () => setTimeout(retour, 0), { once: true }); else retour(); };
    /** Le record qui en bat un autre : l'image en tire les sommets des séances d'avant (F7). */
    const rec = r.avant ? { id: r.id, kind: r.kind, sens: r.sens, perso: r.perso, log: r.log, previous: { kind: r.kind, value: r.avant.valeur, log: r.avant.log } } : null;
    const FAIRE = {
      story: () => root.TitanStory.open({ kind: "achievement", input: { type: "record", title: nom, value: ecrit, sport, sportId: r.sport, previous: avant || null, rec, date: r.log.date, name: root.titanShell?.user?.()?.guest ? "" : root.titanShell?.user?.()?.name || "" } }, { isCurrent: actuelle }).then(apres),
      carte: () => root.TitanCard.open({ kind: "record", eyebrow: T("marque.titreImage", { sport }), title: nom, value: ecrit, detail: avant ? T("marque.avantImage", { valeur: avant }) : T("marque.premierImage"), date: M.jourLong(r.date), context: M.precision(r), rec,
        name: root.TitanCard.userName(), filename: "titan-record", isCurrent: actuelle }).then(apres),
      amis: () => root.TitanShare.open({ kind: "record", title: `${sport} : ${V.minuscule(nom)} ${ecrit}`, detail: avant ? T("marque.avantImage", { valeur: avant }) : "", sport: r.sport, logId: r.log.syncStatus === "confirmed" ? r.log.id : null }).then(retour),
    };
    const choix = [["story", "share", root.TitanStory], ["carte", "share", root.TitanCard], ["amis", "group", root.TitanShare?.available()]].filter(([, , la]) => la);
    let parti = false;
    const d = UI.feuille({ titre: T("marque.partager"), surFermeture: () => { if (!parti) setTimeout(retour, 0); },
      contenu: `<div>${choix.map(([id, icone]) => UI.rangee({ visuel: UI.icone(icone), titre: T(`marque.${id}`), detail: T(`marque.${id}Detail`), action: true, attrs: { "data-partage": id } })).join("")}</div>` });
    d.addEventListener("click", (e) => {
      const quoi = e.target instanceof Element ? e.target.closest("[data-partage]")?.getAttribute("data-partage") : "";
      if (!quoi) return;
      parti = true;
      d.close();
      if (actuelle()) void FAIRE[quoi]();
    });
  }

  /* ---------- Départ ---------- */
  function toucher(e) {
    const b = e.target instanceof Element ? e.target.closest("[data-filtre], [data-partager], [data-record]") : null;
    if (!(b instanceof HTMLElement)) return;
    // Le compte a changé sans prévenir : ce qui est à l'écran n'est plus à cette personne.
    if (!encore(vu)) { e.preventDefault(); return effacer(); }
    if (b.dataset.filtre) return void choisirSport();
    if ("partager" in b.dataset) return montree ? partager() : undefined;
    if (!large.matches || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    if (demandee() !== b.dataset.record) history.pushState({}, "", b.getAttribute("href"));
    rendre();
  }
  let parti = false;
  function partir() {
    if (!zone || !root.state?.user) return;
    if (!parti) {
      parti = true;
      SP().ensure();
      page.addEventListener("click", toucher);
      large.addEventListener("change", () => { if (vu) rendre(); });
      root.addEventListener("popstate", () => { if (vu) rendre(); });
    }
    rendre();
  }
  let prevu = false;
  const plusTard = () => { if (prevu) return; prevu = true; requestAnimationFrame(() => { prevu = false; partir(); }); };
  for (const ev of ["titan:account-changing", "titan:account-changed"]) root.addEventListener(ev, effacer);
  root.addEventListener("titan:history-updated", () => { if (root.titanAccountTransition?.active) return effacer(); attend = false; partir(); });
  root.addEventListener("titan:history-error", () => { if (attend && zone) { poser(`<p class="t-texte" role="status">${ecrire(T("nonArrivees"))}</p>`); zone.setAttribute("aria-busy", "false"); } });
  for (const ev of ["online", "offline"]) root.addEventListener(ev, () => { if (vu) plusTard(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(window);
