/* TITAN · Les objectifs (/objectifs ; HUMAN DESIGN III, lot L4 : PLA-08 à PLA-11). La liste, la page d'un objectif (?objectif=<id>), les
   archivés (?archives), et la feuille qui en crée un (?nouveau). js/sport-insights.js compte, js/core/accueil.js dit ce qu'il reste ;
   un compte écrit dans sport_goals (droits et révision vérifiés par le serveur), la découverte garde ses objectifs sur l'appareil. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`objectifs.${cle}`, v);
  const F = () => root.TitanFormat, S = () => root.TitanSports, A = () => root.TitanAccueil, O = () => root.TitanObjectif, D = () => root.TitanData, V = () => root.TitanPrevoir, N = () => root.TitanNouvelle, K = () => root.TitanFiche;
  const JOUR = 86400000, MESURES = ["distance", "minutes", "days", "sessions"];
  const date = (k) => new Date(`${k}T12:00:00`);
  const jour = (k) => date(k).toLocaleDateString("fr-FR", { day: "numeric", month: "long" }).replace(/^1 /, "1er ");
  const connu = (id) => Boolean(id && root.SPORTS_CONFIG?.[id]);

  /* ---------- La page d'un objectif ---------- */
  /** crete : la page montre ses semaines (F20). Ce qu'il reste ne se compte plus en séances d'habitude : la crête dit les vraies. */
  function phraseHtml(g, e, crete) {
    if (e.etat === "atteint") return T("atteint");
    if (e.etat === "fini") return T("fini", { jour: jour(g.end_date) });
    return e.etat === "avenir" ? T("avenir", { jour: jour(g.start_date) }) : O().resteConcret(e, { habitude: !crete });
  }
  function courbeHtml(g, e, logs, now) {
    if (e.etat === "avenir") return "";
    const c = A().cumul(g, logs, { now }), dire = (v) => O().valeur(g.metric, v), court = (v) => (g.metric === "minutes" ? (v > 0 ? F().duration(v) : "0") : F().number(v, v < 10 ? 1 : 0));
    // Au départ, l'écart s'arrondit à zéro, ou le nombre attendu à ce qui est déjà fait : c'est être dans le rythme.
    const pas = g.metric === "distance" ? 10 : 1, ecart = Math.round((e.valeur - c.aujourdhui) * pas) / pas, regulier = Math.round(c.aujourdhui);
    const phrase = e.etat !== "encours" ? T("finaleCourbe", { fait: dire(e.valeur) }) : c.rythme === "avance" && ecart > 0 ? T("avance", { ecart: dire(ecart) }) : c.rythme === "apres" && regulier > e.valeur ? T("apres", { valeur: dire(regulier) }) : T("dedans");
    const n = c.jours.length, repere = (i) => ({ index: i, texte: date(c.jours[i]).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) });
    return `<section class="oj-courbe">${UI.ligne({ phrase, valeurs: c.valeurs, attendu: c.attendu, libelles: c.jours.map(jour), reperes: n > 2 ? [repere(0), repere(Math.floor((n - 1) / 2)), repere(n - 1)] : [], famille: g.sport ? S().familyOf(g.sport) : "", format: dire, court })}</section>`;
  }
  const DERNIERES = 5;
  function compteesHtml(g, logs, now, toutes) {
    const p = root.TitanInsights.goalProgress(g, logs, new Date(now)), liste = [...p.contributors].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), sans = p.sources.length - p.contributors.length;
    if (!liste.length) return p.upcoming ? "" : `<section class="oj-comptees"><p class="t-secondaire">${ecrire(T("aucune"))}</p></section>`;
    return `<section class="oj-comptees"><h2 class="t-section">${ecrire(T("comptees"))}</h2><div>${(toutes ? liste : liste.slice(0, DERNIERES)).map((l) => K().rangee(l, { now: new Date(now) })).join("")}</div>${g.metric === "minutes" && sans > 0 ? `<p class="t-secondaire">${ecrire(T("sansDuree", { n: sans }))}</p>` : ""}${!toutes && liste.length > DERNIERES ? UI.bouton({ libelle: T("toutes"), genre: "texte", attrs: { "data-toutes": true } }) : ""}</section>`;
  }
  /** crete : la crête du plan, ou sa place pendant qu'elle se lit ; vide, la courbe du rythme. */
  function pageHtml(g, logs, { now = new Date(), toutes = false, crete = "" } = {}) {
    const e = A().objectif(g, logs, { now }), [, nombre, unite] = O().valeur(g.metric, e.valeur).match(/^(.*?)(?:\s(\D+))?$/) || [], cible = g.metric === "distance" ? F().number(e.cible, 2) : O().valeur(g.metric, e.cible);
    const grand = g.metric === "minutes" ? UI.chiffre({ valeur: O().valeur(g.metric, e.valeur), unite: T("sur", { unite: "", cible }).trim(), taille: "tres-grand" }) : UI.chiffre({ valeur: nombre, unite: g.metric === "distance" ? T("sur", { unite: unite || "km", cible }) : T("sur", { unite: "", cible }).trim(), taille: "tres-grand" });
    const geste = g.archived_at ? ["restaurer", "data-restaurer"] : e.etat === "atteint" ? ["nouvel", "data-nouveau"] : e.etat === "fini" ? ["recommencer", "data-recommencer"] : ["prevoir", "data-prevoir"];
    return `<div class="oj-page"><p class="oj-chiffre">${grand}</p>${UI.barre({ valeur: e.valeur, max: e.cible, nom: g.title })}<p class="t-texte">${ecrire(g.archived_at ? T("archive") : phraseHtml(g, e, crete))}</p>${UI.bouton({ libelle: T(geste[0]), attrs: { [geste[1]]: true } })}${crete || courbeHtml(g, e, logs, now)}${compteesHtml(g, logs, now, toutes)}</div>`;
  }

  /* ---------- La liste ---------- */
  /** Quatre propositions, la première dans le sport le plus pratiqué. */
  const PAR_MOIS = { running: 100, trail: 80, cycling: 300, gravel: 250, mountain_bike: 150, walking: 60, hiking: 60, swimming: 12, open_water_swimming: 12, para_swimming: 12, finswimming: 12 };
  function modeles({ logs = [], favoris = [], now = new Date() } = {}) {
    const compte = new Map();
    for (const l of logs) if (connu(l?.sport)) compte.set(l.sport, (compte.get(l.sport) || 0) + 1);
    const sien = [...compte.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || (favoris || []).find(connu) || "";
    const liste = sien ? [["distance", "swim"].includes(S().formOf(sien)) ? { metric: "distance", target: PAR_MOIS[sien] || 50, days: 30, sport: sien } : { metric: "sessions", target: 12, days: 28, sport: sien }] : [];
    liste.push({ metric: "days", target: 12, days: 28, sport: "" }, { metric: "minutes", target: 600, days: 30, sport: "" }, { metric: "sessions", target: 8, days: 28, sport: "" });
    const debut = F().dateKey(new Date(now));
    return liste.map((m) => { const v = { ...m, start_date: debut, end_date: F().dateKey(F().addDays(new Date(now), m.days - 1)) }; return { ...v, title: nomPropose(v) }; });
  }
  /** « 100 km de course en décembre », « 12 jours de sport » */
  function nomPropose({ metric, target, sport, start_date, end_date }) {
    const n = Number(target) || 0, nom = T(`noms.${metric}`, { valeur: O().valeur(metric, n), de: connu(sport) ? V().de(N().nomCourt(sport)) : T("noms.sport") });
    const a = date(start_date), b = date(end_date), plein = start_date && end_date && a.getDate() === 1 && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() && new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate() === b.getDate();
    return (plein ? T("noms.mois", { nom, mois: a.toLocaleDateString("fr-FR", { month: "long" }) }) : nom).replace(/\s/g, " ");
  }
  const modelesHtml = (o) => `<section class="oj-proposees"><p class="t-secondaire">${ecrire(T("ajuster"))}</p><div>${modeles(o).map((m, i) => UI.rangee({ visuel: `<span class="sp"${m.sport ? ` data-famille="${UI.famille(S().familyOf(m.sport))}"` : ""}>${UI.icone(m.sport ? S().iconOf(m.sport) : m.metric === "minutes" ? "clock" : m.metric === "days" ? "calendar" : "target")}</span>`, titre: m.title, detail: m.days % 7 ? T("modeleMois", { n: m.days }) : T("modeleDetail", { semaines: m.days / 7 }), action: true, attrs: { "data-modele": i, "aria-haspopup": "dialog" } })).join("")}</div></section>`;
  function listeHtml(goals, logs, { now = new Date(), archives = false, favoris = [] } = {}) {
    const tous = (goals || []).map((g) => ({ objectif: g, etat: A().objectif(g, logs, { now }) })), par = (a, b) => String(a.objectif.end_date).localeCompare(String(b.objectif.end_date));
    const ranges = tous.filter((x) => x.objectif.archived_at).sort((a, b) => String(b.objectif.archived_at).localeCompare(String(a.objectif.archived_at))), actifs = tous.filter((x) => !x.objectif.archived_at);
    const fini = (x) => ["atteint", "fini"].includes(x.etat.etat), encours = actifs.filter((x) => !fini(x)).sort(par), termines = actifs.filter(fini).sort((a, b) => par(b, a));
    const total = (x) => (x.etat.mesure === "distance" ? T("compte", { fait: O().valeur("distance", x.etat.valeur), cible: F().number(x.etat.cible, 2) }) : T("compte", { fait: x.etat.mesure === "minutes" ? O().valeur("minutes", x.etat.valeur) : F().number(x.etat.valeur), cible: O().valeur(x.etat.mesure, x.etat.cible) }));
    const rang = (x) => O().rangeeHtml(x, x.etat.etat === "encours" ? undefined : x.etat.etat === "avenir" ? T("avenir", { jour: jour(x.objectif.start_date) }) : T(x.etat.etat === "atteint" ? "reussi" : "manque", { compte: total(x) }));
    if (archives) return ranges.length ? `<div>${ranges.map(rang).join("")}</div>` : `<p class="t-secondaire">${ecrire(T("aucunArchive"))}</p>`;
    const carte = (x) => (x.etat.etat === "encours" ? O().carteHtml(x) : rang(x));
    return `${encours.length ? `<div class="oj-encours">${encours.map(carte).join("")}</div>` : modelesHtml({ logs, favoris, now })}${termines.length ? `<section><h2 class="t-section">${ecrire(T("termines"))}</h2><div>${termines.map(rang).join("")}</div></section>` : ""}${ranges.length ? `<div>${UI.rangee({ titre: T("archives"), detail: T("nombre", { n: ranges.length }), href: "/objectifs?archives", attrs: { "data-archives": true } })}</div>` : ""}`;
  }

  const PERIODES = ["semaine", "mois4", "mois", "trimestre"];
  /** Les dates d'une période : à partir d'aujourd'hui, ou le mois entier. */
  function datesDe(id, now = new Date()) {
    const t = new Date(now), n = { semaine: 7, mois4: 28, trimestre: 90 }[id];
    return { start_date: F().dateKey(n ? t : new Date(t.getFullYear(), t.getMonth(), 1)), end_date: F().dateKey(n ? F().addDays(t, n - 1) : new Date(t.getFullYear(), t.getMonth() + 1, 0)) };
  }
  const periodeDe = (v, now = new Date()) => PERIODES.find((id) => { const d = datesDe(id, now); return d.start_date === v.start_date && d.end_date === v.end_date; }) || "";
  /** @returns {null | { champ: string, phrase: string }} */
  function verifier(v) {
    const non = (champ, cle) => ({ champ, phrase: T(`erreurs.${cle}`) }), jourValide = (k) => /^\d{4}-\d{2}-\d{2}$/.test(k || "");
    if (!(v.target > 0)) return non("target", "cible");
    if (v.target > 1000000) return non("target", "cibleHaute");
    if (["sessions", "days"].includes(v.metric) && v.target !== Math.trunc(v.target)) return non("target", "entier");
    if (!jourValide(v.start_date)) return non("start_date", "debut");
    if (!jourValide(v.end_date)) return non("end_date", "fin");
    if (v.end_date < v.start_date) return non("end_date", "ordre");
    if ((date(v.end_date).getTime() - date(v.start_date).getTime()) / JOUR > 730) return non("end_date", "longue");
    return String(v.title || "").trim() ? null : non("title", "nom");
  }

  const api = { pageHtml, listeHtml, modeles, nomPropose, verifier, datesDe, periodeDe };
  root.TitanObjectifs = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- La page ---------- */
  const zone = document.getElementById("objectifs"), outils = document.querySelector("[data-outils]"), h1 = document.querySelector(".asc-page-head h1");
  if (!zone) return;
  const q = new URLSearchParams(location.search);
  let ou = { id: q.get("objectif") || "", archives: q.has("archives"), toutes: false }, aCreer = q.has("nouveau");
  let contexte = null, goals = null, panne = false, sequence = 0, attendu = false, feuille = null, vus = "";
  const compte = () => D()?.owner(), visiteur = () => String(compte() || "").startsWith("guest_");
  const courant = (c) => Boolean(c) && contexte === c && c.compte === compte() && c.data === D() && c.client === root.titanClient && c.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  function oublier() {
    contexte = null; sequence++; goals = null; panne = false; suivi = null;
    zone.setAttribute("aria-busy", "true");
    zone.innerHTML = UI.ouverture(zone, { nombre: 3 });
    if (outils) outils.innerHTML = "";
    if (feuille?.open) feuille.close();
  }
  function adopter() {
    if (courant(contexte)) return contexte;
    oublier();
    if (!compte() || root.titanAccountTransition?.active) return null;
    contexte = { compte: compte(), data: D(), client: root.titanClient, epoque: root.titanAccountTransition?.epoch };
    // L'objectif ouvert appartient au compte d'avant : le nouveau commence par sa liste.
    if (vus && vus !== contexte.compte) aller("/objectifs", { id: "", archives: false });
    vus = contexte.compte;
    return contexte;
  }
  function aller(adresse, plus) { Object.assign(ou, { toutes: false }, plus); history.replaceState(history.state, "", adresse); }
  async function lire(force = false, c = contexte) {
    if (!courant(c)) return;
    const n = ++sequence;
    let lus, rate = false;
    try { lus = await c.data.goals({ force }); rate = c.data.goalsFailed?.() === true; } catch { rate = true; }
    if (!courant(c) || n !== sequence) return;
    // Une lecture refusée, sans copie ici, n'est pas une liste vide : ni propositions de débutant, ni « n'existe plus ».
    panne = rate; goals = rate ? null : Array.isArray(lus) ? lus : [];
    dessiner();
  }
  async function relire() {
    const c = contexte;
    zone.setAttribute("aria-busy", "true");
    UI.poser(zone, UI.ouverture(zone, { nombre: 3 }));
    await lire(true, c);
    if (courant(c) && document.activeElement === document.body) /** @type {HTMLElement | null} */ (zone.querySelector("[data-relire-objectifs]") || h1)?.focus({ preventScroll: true });
  }

  /* ---------- La crête du plan (F20), drapeau « screens.crete_plan » ---------- */
  const CRETE = { TitanCretePlan: "/js/core/crete-plan.js?v=1", TitanChaine: "/js/core/chaine.js?v=1", TitanTextesCrete: "/js/textes/crete.js?v=1", TitanCreteVue: "/js/app/crete-vue.js?v=1" }, PATIENCE = 4000;
  /** Ce que le coach a prévu, lu une fois par compte et par visite, jamais gardé sur l'appareil. etat : "lit", "lu" ou "panne" ; tard : l'attente
      a assez duré, la courbe prend la place en attendant. */
  let suivi = null, largeur = 0;
  const suiviOuvert = () => root.titanFlags?.enabled?.("screens.coach_followup", false) === true;
  const creteOuverte = () => root.titanFlags?.enabled?.("screens.crete_plan", false) === true;
  function lireSuivi(c) {
    const s = suivi = { c, ouvert: suiviOuvert(), etat: "lit", tard: false, lu: null }, finir = (etat, lu = null) => { if (suivi !== s) return; Object.assign(s, { etat, lu }); if (courant(c)) dessiner(); };
    setTimeout(() => { if (suivi === s && s.etat === "lit") { s.tard = true; if (courant(c)) dessiner(); } }, PATIENCE);
    Promise.all([N().charger(CRETE), N().style("/css/titan/crete.css?v=1")])
      .then(() => root.TitanCreteVue.lire({ moi: c.compte, visiteur: visiteur(), client: c.client })).then((lu) => finir("lu", lu), () => finir("panne"));
  }
  /** La place de la crête : celle de la barre au-dessus d'elle, à côté des séances sur un ordinateur. */
  const place = () => zone.querySelector(".oj-page > .bar")?.clientWidth || zone.clientWidth;
  /** La crête de cet objectif, sa place, ou "" : la page garde alors sa forme d'avant. Une lecture ratée ne montre jamais une crête à moitié. */
  function creteHtml(g, logs) {
    if (!creteOuverte()) { suivi = null; return ""; }
    // Le suivi du coach s'ouvre ou se ferme : ce qui reste lisible change avec lui.
    if (!suivi || suivi.c !== contexte || suivi.ouvert !== suiviOuvert()) lireSuivi(contexte);
    if (suivi.etat === "lit") return suivi.tard ? "" : `<div data-crete="attente">${UI.squelette({ forme: "graphique" })}</div>`;
    largeur = place();
    return suivi.etat === "lu" ? root.TitanCreteVue.page(g, logs, { lu: suivi.lu, largeur }) : "";
  }
  /** Le réseau revient, ou la page sort de la mémoire du navigateur : le coach a pu changer son plan. */
  const relireSuivi = () => { if (suivi && suivi.etat !== "lit") { suivi = null; dessiner(); } };

  function dessiner(encore = true) {
    if (!courant(contexte)) return;
    if (panne) {
      UI.poser(zone, `<div role="status">${UI.vide({ phrase: T("panne"), bouton: { libelle: texte("commun.reessayer"), genre: "second", attrs: { "data-relire-objectifs": true } } })}</div>`);
      return zone.setAttribute("aria-busy", "false");
    }
    if (!goals) return;
    const logs = root.state?.history || [], g = ou.id ? goals.find((x) => x.id === ou.id) : null;
    if (ou.id && !g) { aller("/objectifs", { id: "", archives: false }); UI.message({ texte: T("disparu") }); }
    const titre = g ? g.title : T(ou.archives ? "archives" : "titre");
    if (h1) h1.innerHTML = ecrire(titre);
    document.querySelector("[data-retour]")?.setAttribute("href", g || ou.archives ? "/objectifs" : "/prevoir");
    if (outils) UI.poser(outils, g ? UI.boutonIcone({ icone: "more", nom: texte("progres.menu"), attrs: { "data-menu": true, "aria-haspopup": "dialog" } }) : UI.boutonIcone({ icone: "plus", nom: T("nouvel"), attrs: { "data-nouveau": true, "aria-haspopup": "dialog" } }));
    UI.poser(zone, `${partielle()}${g ? pageHtml(g, logs, { toutes: ou.toutes, crete: creteHtml(g, logs) }) : listeHtml(goals, logs, { archives: ou.archives, favoris: root.state?.user?.favoriteSports })}`);
    // Ouverte depuis la liste, la page n'avait pas encore sa colonne : la crête se redessine à sa taille, avant d'être vue.
    if (encore && zone.querySelector(".oj-crete") && place() !== largeur) return dessiner(false);
    zone.dataset.vue = g ? "objectif" : ou.archives ? "archives" : "liste";
    zone.setAttribute("aria-busy", "false");
    if (aCreer) { aCreer = false; history.replaceState(history.state, "", "/objectifs"); requestAnimationFrame(() => editer()); }
  }
  /** Tant que cet appareil n'a qu'une partie de l'historique, les nombres le disent. */
  function partielle() {
    const c = root.TitanHistoryWindow?.describe?.(root.titanHistoryCoverageOf?.(compte()), { online: navigator.onLine, loading: root.titanHistoryLoading === true });
    return c && c.state !== "complete" ? UI.bandeau({ texte: texte("progres.partielle"), attrs: { "data-coverage": c.state } }) : "";
  }

  /* ---------- Écrire ---------- */
  /** @returns {Promise<any>} */
  async function enregistrer(champs, ancien, c) {
    const non = (cle) => { throw new Error(T(`erreurs.${cle}`)); };
    if (!courant(c)) non("compte");
    if (!champs.archived_at && (!ancien || ancien.archived_at) && (goals || []).filter((g) => !g.archived_at && g.id !== ancien?.id).length >= 50) non("limite");
    if (visiteur()) {
      const ligne = { ...ancien, ...champs, id: ancien?.id || crypto.randomUUID(), user_id: c.compte, revision: (ancien?.revision || 0) + 1, created_at: ancien?.created_at || new Date().toISOString() };
      localStorage.setItem(`titan_goals_v1:${c.compte}`, JSON.stringify([ligne, ...(goals || []).filter((g) => g.id !== ligne.id)]));
      await lire(true, c);
      if (!courant(c)) non("compte");
      return ligne;
    }
    if (!navigator.onLine) non("horsLigne");
    const table = c.client.from("sport_goals"), { data, error } = await (ancien ? table.update(champs).eq("id", ancien.id).eq("user_id", c.compte).eq("revision", ancien.revision) : table.insert({ ...champs, user_id: c.compte })).select().single();
    if (!courant(c)) non("compte");
    if (error) non(error.code === "PGRST116" ? "ailleurs" : String(error.message).includes("GOAL_LIMIT") ? "limite" : "refus");
    if (!data || data.user_id !== c.compte) non("refus");
    await lire(true, c);
    if (!courant(c)) non("compte");
    return data;
  }

  /* ---------- La feuille : créer, modifier ---------- */
  const mesSports = () => { const c = new Map(); for (const l of D().logs()) if (connu(l.sport)) c.set(l.sport, (c.get(l.sport) || 0) + 1); return [...c.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s).slice(0, 6); };
  function editer(ancien = null, modele = null) {
    if (feuille?.open || document.querySelector("dialog[open]") || !courant(contexte)) return;
    const c = contexte, aujourdhui = new Date(), base = ancien || modele || { metric: "distance", target: "", sport: "", start_date: F().dateKey(aujourdhui), end_date: F().dateKey(F().addDays(aujourdhui, 27)), title: "" };
    const v = { metric: base.metric, target: base.target, sport: connu(base.sport) ? base.sport : "", start_date: base.start_date, end_date: base.end_date, title: base.title || "" };
    let nomEcrit = Boolean(ancien), envoi = false;
    const sportHtml = () => UI.rangee({ visuel: v.sport ? UI.sport({ icone: S().iconOf(v.sport), famille: S().familyOf(v.sport) }) : "", titre: T("sport"), complement: v.sport ? S().label(v.sport) : T("tousSports"), action: true, attrs: { "data-sport": true, "aria-haspopup": "dialog" } });
    const d = UI.feuille({
      titre: T(ancien ? "modifier" : "nouvel"), espace: "planning", surFermeture: () => { if (feuille === d) feuille = null; },
      contenu: `<form class="oj-form" novalidate><div><p class="t-ligne">${ecrire(T("mesure"))}</p>${UI.choix({ nom: T("mesure"), actif: v.metric, options: MESURES.map((id) => ({ id, libelle: T(`mesures.${id}`) })) })}</div>
        <div data-champ="cible">${UI.champ({ id: "oj-target", libelle: T("combien"), valeur: v.target === "" ? "" : String(v.target).replace(".", ","), unite: T(`unites.${v.metric}`), taille: "grand", attrs: { name: "target" } })}</div>
        <div data-champ="sport">${sportHtml()}</div>
        <div class="oj-periode"><p class="t-ligne">${ecrire(T("periode"))}</p>${UI.choix({ nom: T("periode"), actif: periodeDe(v), options: PERIODES.map((id) => ({ id, libelle: T(`periodes.${id}`) })) })}
        <div class="oj-dates">${UI.champ({ id: "oj-start_date", libelle: T("debut"), valeur: v.start_date, type: "date", taille: "texte", attrs: { name: "start_date" } })}${UI.champ({ id: "oj-end_date", libelle: T("fin"), valeur: v.end_date, type: "date", taille: "texte", attrs: { name: "end_date" } })}</div></div>
        ${UI.champ({ id: "oj-title", libelle: T("nom"), valeur: v.title, taille: "texte", clavier: "text", attrs: { name: "title", maxlength: 100 } })}
        <button type="submit" hidden></button></form>`,
      // La phrase d'un refus se lit au-dessus du bouton : dans la forme, le bouton la couvrait.
      pied: `<p class="pv-erreur" id="oj-erreur" role="alert"></p>${UI.bouton({ libelle: T(ancien ? "enregistrer" : "creer"), attrs: { "data-enregistrer": true } })}`,
    });
    feuille = d;
    const forme = d.querySelector("form"), champ = (n) => /** @type {HTMLInputElement} */ (forme.querySelector(`#oj-${n}`)), erreur = d.querySelector("#oj-erreur"), bouton = /** @type {HTMLButtonElement} */ (d.querySelector("[data-enregistrer]"));
    const permis = () => { if (d.open && courant(c)) return true; if (d.open) d.close(); return false; };
    const lireForme = () => { const n = champ("target").value.trim().replace(/\s/g, "").replace(",", "."); Object.assign(v, { target: n === "" ? NaN : Number(n), start_date: champ("start_date").value, end_date: champ("end_date").value, title: champ("title").value.trim() }); };
    const renommer = () => { lireForme(); if (!nomEcrit) champ("title").value = v.target > 0 ? nomPropose(v) : ""; };
    const effacer = () => { erreur.textContent = ""; for (const x of forme.querySelectorAll("[aria-invalid]")) { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-errormessage"); x.closest(".champ")?.classList.remove("e"); } };
    const refuser = (nom, dit) => {
      effacer();
      erreur.textContent = UI.insecables(dit);
      const el = nom ? champ(nom) : null;
      if (!el) return;
      el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-errormessage", "oj-erreur"); el.closest(".champ")?.classList.add("e");
      el.focus();
    };
    renommer();
    forme.addEventListener("titan:choix", (e) => {
      if (!permis()) return;
      const id = /** @type {CustomEvent} */ (e).detail.choix;
      if (PERIODES.includes(id)) {
        const d = datesDe(id);
        champ("start_date").value = d.start_date; champ("end_date").value = d.end_date;
        effacer(); return renommer();
      }
      v.metric = id;
      const u = forme.querySelector("#oj-target-unite"); if (u) u.textContent = T(`unites.${v.metric}`);
      effacer(); renommer();
    });
    forme.addEventListener("input", (e) => {
      if (!permis() || !(e.target instanceof HTMLInputElement)) return;
      if (e.target.name === "title") nomEcrit = e.target.value.trim() !== "";
      effacer(); if (e.target.name !== "title") renommer();
      if (e.target.type === "date") { const ici = periodeDe(v), radios = [...forme.querySelectorAll('.oj-periode [role="radio"]')]; radios.forEach((r, i) => { const on = /** @type {HTMLElement} */ (r).dataset.choix === ici; r.setAttribute("aria-checked", String(on)); /** @type {HTMLElement} */ (r).tabIndex = on || (!ici && !i) ? 0 : -1; }); }
    });
    const choisirSport = (id) => { v.sport = id; forme.querySelector('[data-champ="sport"]').innerHTML = sportHtml(); renommer(); /** @type {HTMLElement} */ (forme.querySelector("[data-sport]"))?.focus(); };
    d.addEventListener("click", async (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-sport], [data-enregistrer]") : null;
      if (!(b instanceof HTMLElement) || !permis()) return;
      if (b.hasAttribute("data-sport")) {
        const liste = [...new Set([v.sport, ...mesSports()].filter(Boolean))], r = await UI.choisir({ titre: T("sport"), espace: "planning", actif: v.sport || "tous", options: [{ id: "tous", libelle: T("tousSports") }, ...liste.map((id) => ({ id, libelle: S().label(id) })), { id: "autre", libelle: T("autreSport") }] });
        if (!r || !permis()) return;
        if (r === "autre") return void requestAnimationFrame(() => N().tous({ choisir: (id) => { if (permis()) choisirSport(id); } }));
        return choisirSport(r === "tous" ? "" : r);
      }
      void soumettre();
    });
    forme.addEventListener("submit", (e) => { e.preventDefault(); if (permis()) void soumettre(); });
    async function soumettre() {
      if (envoi) return;
      lireForme();
      const faute = verifier(v);
      if (faute) return refuser(faute.champ, faute.phrase);
      effacer();
      envoi = true; bouton.disabled = true;
      try {
        const ligne = await enregistrer({ title: v.title, metric: v.metric, target: v.target, sport: v.sport || null, start_date: v.start_date, end_date: v.end_date }, ancien, c);
        if (!courant(c)) return;
        if (!ancien) root.TitanAnalytics?.track("goal_created", { kind: v.metric, family: v.sport ? S().familyOf(v.sport) : undefined });
        // La feuille a été fermée pendant l'envoi : la liste est à jour, rien ne vient couper ce que la personne fait maintenant.
        if (!d.open) return;
        d.close();
        if (!ancien && (ou.archives || ou.id)) { aller("/objectifs", { id: "", archives: false }); dessiner(); }
        UI.message({ texte: T(ancien ? "modifie" : "cree") });
        requestAnimationFrame(() => /** @type {HTMLElement | null} */ (zone.querySelector(`[data-objectif="${CSS.escape(ligne.id)}"]`))?.focus({ preventScroll: true }));
      } catch (x) {
        if (d.open && courant(c)) refuser("", x.message);
      } finally {
        envoi = false; bouton.disabled = false;
      }
    }
  }

  async function ranger(g, archiver) {
    const c = contexte;
    if (archiver && (await UI.demander({ titre: T("archiverTitre"), phrase: T("archiverTexte"), oui: T("archiver"), espace: "planning" })) !== true) return;
    try { await enregistrer({ archived_at: archiver ? new Date().toISOString() : null }, g, c); } catch (x) { if (courant(c)) UI.message({ texte: x.message }); return; }
    if (archiver) { aller("/objectifs", { id: "", archives: false }); dessiner(); }
    UI.message({ texte: T(archiver ? "archiveFait" : "restaureFait") });
    requestAnimationFrame(() => /** @type {HTMLElement | null} */ (h1)?.focus({ preventScroll: true }));
  }
  async function menu(g) {
    const c = contexte, options = [["modifier"], [g.archived_at ? "restaurer" : "archiver"], ["tous"], ["nouvel"]].map(([id]) => ({ id, libelle: T(id) }));
    const r = await UI.choisir({ titre: g.title, actif: "", espace: "planning", options });
    if (!r || !courant(c)) return;
    if (r === "tous") return location.assign("/objectifs");
    requestAnimationFrame(() => (r === "modifier" ? editer(g) : r === "nouvel" ? editer() : void ranger(g, r === "archiver")));
  }
  h1?.setAttribute("tabindex", "-1");
  const clic = (e) => {
    const b = e.target instanceof Element ? e.target.closest("button") : null;
    if (!b || !courant(contexte)) return;
    if ("relireObjectifs" in b.dataset) return void relire();
    if (!goals) return;
    const g = goals.find((x) => x.id === ou.id), d = b.dataset;
    if ("nouveau" in d) return editer();
    if (d.modele) return editer(null, modeles({ logs: root.state?.history || [], favoris: root.state?.user?.favoriteSports })[Number(d.modele)]);
    if (!g) return;
    if ("menu" in d) return void menu(g);
    if ("toutes" in d) { ou.toutes = true; dessiner(); return void /** @type {HTMLElement | null} */ (zone.querySelectorAll(".oj-comptees .lig")[DERNIERES])?.focus({ preventScroll: true }); }
    if ("restaurer" in d) return void ranger(g, false);
    if ("prevoir" in d) return void V().ouvrir({ sport: g.sport || "" });
    if ("recommencer" in d) {
      const jours = Math.round((date(g.end_date).getTime() - date(g.start_date).getTime()) / JOUR), v = { metric: g.metric, target: Number(g.target), sport: g.sport || "", start_date: F().dateKey(new Date()), end_date: F().dateKey(F().addDays(new Date(), jours)) };
      return editer(null, { ...v, title: "" });
    }
  };
  zone.addEventListener("click", clic);
  outils?.addEventListener("click", clic);

  function partir() {
    if (!root.TitanInsights) return;
    S().ensure();
    const avant = contexte, c = adopter();
    if (!c) return;
    if (c !== avant) void lire(false, c); else dessiner();
  }
  function redemander() {
    if (attendu) return;
    attendu = true;
    requestAnimationFrame(() => { attendu = false; partir(); });
  }
  root.addEventListener("titan:history-updated", redemander);
  root.addEventListener("titan:account-changing", oublier);
  root.addEventListener("titan:account-changed", redemander);
  root.addEventListener("titan:flags-updated", redemander);
  root.addEventListener("online", () => { if (suivi?.etat === "panne") relireSuivi(); });
  root.addEventListener("pageshow", (e) => { if (/** @type {PageTransitionEvent} */ (e).persisted) relireSuivi(); });
  root.addEventListener("resize", () => { if (suivi?.etat === "lu" && zone.querySelector(".oj-crete") && place() !== largeur) redemander(); });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(typeof window === "undefined" ? globalThis : window);
