/* TITAN · Espace coach (HUMAN DESIGN III, lot L8 : COA-02, COA-05, COA-06, COA-07). Trois onglets au plus : Sportifs, Programmes si
   screens.coach_programs est ouvert, Messages. Le tableau dit qui a besoin du coach ; une ligne ouvre le sportif, un bouton agit.
   Le partage est celui que chaque sportif a choisi : rien de plus ne se lit, rien ne s'écrit dans son journal. */
(root => (root.TitanCoachModules ||= []).push((C) => {
  "use strict";
  const { T, F, UI, lectures: L } = C, P = root.TitanCoachUI, TB = root.TitanCoachTableau;
  const { esc, ecrire } = UI;
  const W = () => root.TitanCoachWorkspace;
  const today = () => F().dateKey(new Date());
  const RECENTES = 5, GRATUITES = 3;
  /** Le tableau : ce qui est cherché, l'ordre gardé, combien de sportifs sont montrés, et si la personne y a déjà touché. */
  const neuf = () => ({ cherche: "", sport: "", ordre: [], montres: L.PREMIERS, touche: false, pret: false, entier: false });
  let tab = neuf(), toutesTaches = false;
  /** Le tableau en une lecture (coach-traiter.js) prend la place de celui-ci dès qu'il a quelque chose à montrer : jamais un écran vide entre
      les deux, même quand les drapeaux du compte arrivent après l'ouverture. */
  const tour = () => C.traiter.ouvert() && (C.traiter.pret() || !tab.pret);
  C.vider.push(() => { tab = neuf(); toutesTaches = false; });

  /* ---------- Une ligne par sportif ---------- */
  function ligne(l) {
    const e = L.ensemble(), s = L.connu(l.id)?.semaines, siennes = e.prevus ? e.prevus[l.id] || [] : null, prevues = siennes && TB.prevu(siennes);
    const nonLus = Number(e.nonLus?.[l.id]) || 0, vue = e.dernieres ? e.dernieres[l.id] : undefined, { su, jours } = TB.silence({ resume: s?.resume, derniere: vue });
    return { lien: l, lu: Boolean(s), resume: s?.resume || null, nonLus, jours, vue, ...montree(s, siennes), refus: TB.refus(siennes),
      action: TB.action({ lien: l, nonLus, decision: C.suivi.ouvert() && C.suivi.decisions().has(l.id), prevues, lu: su, jours }) };
  }
  /** La semaine que le coach regarde : la semaine finie jusqu'au mardi soir, ensuite celle en cours. */
  function montree(s, taches) {
    const passee = TB.passee();
    return { passee, semaine: s ? (passee ? s.passee : s.resume.semaine) : null, prevues: taches && (passee ? TB.prevuPasse(taches) : TB.prevu(taches)) };
  }
  const tous = () => C.mesLiens("coach").map(ligne);
  /** L'ordre se calcule quand les réponses arrivent. Dès que la personne a touché la liste, plus rien ne bouge : la suite s'ajoute. */
  function ordonner() {
    const lignes = tous(), ids = new Set(lignes.map((x) => x.lien.id));
    const garde = tab.touche ? tab.ordre.filter((id) => ids.has(id)) : [];
    tab.ordre = [...garde, ...TB.ranger(lignes.filter((x) => !garde.includes(x.lien.id))).map((x) => x.lien.id)];
  }
  function visibles() {
    if (tour()) return visiblesDuTour();
    const parId = new Map(tous().map((x) => [x.lien.id, x])), range = tab.ordre.map((id) => parId.get(id)).filter(Boolean);
    if (!tab.cherche && !tab.sport) return range.slice(0, tab.montres);
    const vus = new Set((W()?.roster({ links: C.instantane()?.links || [], owner: C.compte(), query: tab.cherche, sport: tab.sport }) || []).map((l) => l.id));
    return range.filter((x) => vus.has(x.lien.id));
  }
  /** Tout est déjà lu : dix lignes d'abord, puis toutes. L'ordre ne bouge plus dès que la personne a touché la liste. */
  function visiblesDuTour() {
    const lus = C.traiter.lus(), parId = new Map(lus.map((x) => [x.lien.id, x])), garde = tab.touche ? tab.ordre.filter((id) => parId.has(id)) : [];
    tab.ordre = [...garde, ...C.traiter.ranger(lus.filter((x) => !garde.includes(x.lien.id))).map((x) => x.lien.id)];
    const range = tab.ordre.map((id) => parId.get(id));
    if (!tab.cherche && !tab.sport) return range.slice(0, tab.entier ? Infinity : C.traiter.LIGNES);
    const vus = new Set((W()?.roster({ links: C.instantane()?.links || [], owner: C.compte(), query: tab.cherche, sport: tab.sport }) || []).map((l) => l.id));
    return range.filter((x) => vus.has(x.lien.id));
  }
  /** Tous ceux que la recherche et le sport laissent voir, montrés ou non : ce que « tout choisir » choisit. Un suivi en pause n'en est pas. */
  C.correspondants = () => {
    const liens = C.mesLiens("coach").filter((l) => !l.paused);
    if (!tab.cherche && !tab.sport) return liens;
    const vus = new Set((W()?.roster({ links: C.instantane()?.links || [], owner: C.compte(), query: tab.cherche, sport: tab.sport }) || []).map((l) => l.id));
    return liens.filter((l) => vus.has(l.id));
  };
  const portee = (l) => (l.paused ? T("pause") : l.sport ? P.nomSport(l.sport) : "");
  const pageDe = (l) => C.adresse({ sportif: l.id });
  /** « Course à pied 8 km, hier » : le sport et la mesure disent plus que la date seule. */
  const derniere = (x) => { const d = x.lu && x.resume.derniere, jour = (v) => P.passe(v).replace(/ /g, "\u00A0"); return !x.lu ? "…" : d ? `${[P.nomSport(d.sport), P.mesure(d).split(", ")[0]].filter(Boolean).join(" ")}, ${jour(d.date)}` : x.vue ? P.majuscule(jour(x.vue)) : T("tableau.aucune"); };
  const agir = (x, court) => (x.action ? UI.bouton({ libelle: T(`actions.${x.action}${court ? "Court" : ""}`), genre: "second", petit: true, attrs: { "data-agir": x.action, "data-pour": x.lien.id, "aria-label": T("actions.pour", { action: T(`actions.${x.action}`), nom: C.autre(x.lien, "coach") }) } }) : "");
  const semaineDite = (x) => (!x.lu ? "…" : !x.semaine.seances ? T("tableau.repos") : x.semaine.minutes ? F().duration(x.semaine.minutes) : T("bilan.seances", { n: x.semaine.seances }));
  /** court : dans le tableau, la colonne dit déjà de quoi il s'agit. */
  const prevuDit = (x, court = false) => (!x.prevues ? "—" : x.prevues.sur ? T(x.passee && !court ? "tableau.faites" : "tableau.sur", { n: x.prevues.faites, de: x.prevues.sur }) : T("tableau.rien"));
  const refusDit = (x) => (x.refus?.length ? T("tableau.refusees", { n: x.refus.length }) : "");
  function creteDe(x) {
    if (!x.lu) return '<span class="co-attend" aria-hidden="true"></span>';
    const total = x.resume.minutes.reduce((a, b) => a + b, 0);
    return total ? `${UI.crete({ minutes: x.resume.minutes, seul: true })}<span class="hors-ecran">${esc(T("tableau.douze", { duree: F().duration(total) }))}</span>` : `<span class="t-secondaire">${ecrire(T("tableau.rien"))}</span>`;
  }
  const tableauHtml = (rows) => `<table class="co-table" data-co-tableau><caption class="hors-ecran">${esc(T("tableau.nom"))}</caption><thead><tr>${["sportif", "semaines", TB.passee() ? "semainePassee" : "semaine", "prevu", "derniere", "faire"].map((k, i) => `<th scope="col" class="t-legende${i === 2 || i === 3 ? " n" : ""}">${ecrire(T(`tableau.${k}`))}</th>`).join("")}</tr></thead><tbody>${rows.map((x) => `<tr data-sportif="${esc(x.lien.id)}" data-action="${esc(x.action)}"><th scope="row"><a href="${esc(pageDe(x.lien))}">${P.portrait(C.autre(x.lien, "coach"), "", C.autreId(x.lien, "coach"))}<span class="c"><span class="t-ligne">${ecrire(C.autre(x.lien, "coach"))}</span>${portee(x.lien) ? `<span class="t-secondaire">${ecrire(portee(x.lien))}</span>` : ""}</span></a></th>${x.lien.paused ? `<td colspan="5" class="t-secondaire">${ecrire(T("tableau.enPause"))}</td>` : `<td>${creteDe(x)}</td><td class="n t-texte">${ecrire(semaineDite(x))}</td><td class="n t-texte">${ecrire(prevuDit(x, true))}${refusDit(x) ? `<span class="t-secondaire" data-refus>${ecrire(refusDit(x))}</span>` : ""}</td><td class="t-secondaire">${ecrire(derniere(x))}</td><td>${agir(x, false)}</td>`}</tr>`).join("")}</tbody></table>`;
  /** Au téléphone : le nom, une phrase, un geste. */
  function phraseDe(x) {
    if (x.lien.paused) return T("pause");
    if (x.nonLus) return T("messages.nouveaux", { n: x.nonLus });
    if (!x.lu) return "";
    if (x.action === "nouvelles") return x.jours === null ? T("tableau.jamais") : T("tableau.silence", { n: x.jours });
    if (x.action === "proposer" && x.refus.length) return x.refus.length > 1 ? T("tableau.seancesRefusees", { n: x.refus.length }) : T("tableau.aRefuse", { seance: x.refus[0].title });
    const derniereDate = x.resume.derniere?.date || x.vue;
    if (x.passee && (x.semaine.seances || x.prevues?.sur)) return [T("tableau.laSemainePassee", { dit: semaineDite(x) }), x.prevues?.sur ? prevuDit(x) : ""].filter(Boolean).join(", ");
    if (!derniereDate) return T("tableau.jamais");
    return !x.passee && x.semaine.seances ? T("tableau.cetteSemaine", { dit: semaineDite(x) }) : T("tableau.vu", { jour: P.passe(derniereDate) });
  }
  const listeHtml = (rows) => `<ul class="cm-liste" data-co-tableau>${rows.map((x) => `<li><div class="lig co-sportif" data-sportif="${esc(x.lien.id)}" data-action="${esc(x.action)}"><a href="${esc(pageDe(x.lien))}">${P.portrait(C.autre(x.lien, "coach"), "", C.autreId(x.lien, "coach"))}<span class="c"><span class="t-ligne">${ecrire(C.autre(x.lien, "coach"))}</span><span class="t-secondaire">${ecrire(phraseDe(x))}</span></span></a>${agir(x, true)}</div></li>`).join("")}</ul>`;

  /* ---------- L'onglet Sportifs ---------- */
  function rechercheHtml(liens) {
    if (liens.length <= L.PREMIERS || !C.drapeau("screens.coachworkspace")) return "";
    const sports = [...new Set(liens.map((l) => l.sport).filter(Boolean))].sort();
    return `<div class="co-recherche" data-co-roster><div class="recherche">${UI.icone("search")}<input type="search" id="co-cherche" data-roster-query maxlength="80" autocomplete="off" aria-label="${esc(T("tableau.chercher"))}" placeholder="${esc(T("tableau.chercherCourt"))}" value="${esc(tab.cherche)}"></div>${sports.length ? UI.filtre({ libelle: tab.sport ? P.nomSport(tab.sport) : T("seance.sport"), actif: Boolean(tab.sport), choix: true, attrs: { "data-roster-sport": tab.sport } }) : ""}</div>`;
  }
  function pauseHtml(a) {
    return a.pause ? `<div class="co-bloc" data-co-paused-offer role="status"><p class="t-ligne">${ecrire(T("places.pauses", { n: a.pause }))}</p>${P.phrase(T(a.offre ? "places.pauseOffre" : "places.pauseSans", { n: a.places }))}${P.phrase(T("places.garde"))}${P.boutons(UI.bouton({ libelle: T("places.offres"), genre: "second", petit: true, href: "/pour-les-coachs" }))}</div>` : "";
  }
  /** Personne à suivre encore : ce que l'espace permet, et le premier geste. */
  const premierHtml = (a) => `<section class="co-bloc" data-co-limited><h2 class="t-section">${ecrire(T("premier.titre"))}</h2><p class="t-texte">${ecrire(T("premier.phrase"))}</p>${P.phrase(a.offre ? T("premier.offre", { n: a.places }) : T("premier.gratuit"))}${UI.bouton({ libelle: T("inviterSportif"), icone: "userPlus", attrs: { "data-invite": true } })}${UI.bouton({ libelle: T("places.offres"), genre: "texte", href: "/pour-les-coachs" })}</section>`;
  function invitationsHtml() {
    const s = C.instantane().invites || [];
    return s.length ? P.section(T("invitations.titre"), P.liste(s.map((v) => `<div class="lig" data-invitation="${esc(v.id)}"><span class="c"><span class="t-ligne">${ecrire(T("invitations.creee", { jour: P.jour(v.created_at) }))}</span><span class="t-secondaire">${ecrire(T("invitations.jusque", { jour: P.jour(v.expires_at) }))}</span></span>${P.petit(T("invitations.annuler"), { "data-cancel-invite": v.id }, "texte")}</div>`)), { attrs: { "data-invitations": true } }) : "";
  }
  function offreHtml(a) {
    const s = C.instantane(), n = C.mesLiens("coach").length;
    // Sans offre Coach : trois places gratuites. TITAN+ en donne davantage, et TITAN+ se paie.
    if (!a.offre) return P.phrase(T(a.places > GRATUITES ? "places.simples" : "places.gratuites", { n, de: a.places }), { "data-places": true });
    const trop = Number(s.seatsUsed) - a.places;
    return `<div data-co-plan>${P.phrase(T("places.plan", { offre: T(a.offre.plan === "coach_pro" ? "places.ultra" : "places.coach"), n, de: a.places }))}${P.phrase(T("places.inclus"))}${trop > 0 ? P.phrase(T("places.enTrop", { n: trop })) : ""}</div>`;
  }
  /** Texte agrandi : quand les colonnes ne tiennent plus, l'ordinateur montre la liste du téléphone. Les deux n'ont pas la même hauteur, donc
      la barre de défilement peut paraître ou disparaître : la liste ne rend la place au tableau qu'avec 24 px de plus. */
  let enListe = false;
  const enTableau = () => { enListe = (document.getElementById("coaching")?.clientWidth || Infinity) < 38 * parseFloat(getComputedStyle(document.documentElement).fontSize) + (enListe ? 24 : 0); return C.grand.matches && !enListe; };
  function resultatsHtml(liens) {
    if (tour()) return tourHtml(liens);
    if (!tab.pret) return P.sablier(Math.min(5, liens.length));
    const rows = visibles(), filtre = Boolean(tab.cherche || tab.sport), reste = filtre ? 0 : liens.length - rows.length;
    return `${rows.length ? (enTableau() ? tableauHtml(rows) : listeHtml(rows)) : P.phrase(T("tableau.introuvable"))}${reste > 0 ? UI.bouton({ libelle: T("tableau.autres", { n: reste }), genre: "texte", petit: true, attrs: { "data-suite-sportifs": true } }) : ""}${filtre ? `<p class="hors-ecran" role="status">${ecrire(T("tableau.trouves", { n: rows.length }))}</p>` : ""}${L.ensemble().prevus === false ? P.phrase(T("tableau.prevuPanne"), { "data-prevu-panne": true }) : ""}`;
  }
  function tourHtml(liens) {
    if (!C.traiter.pret()) return P.sablier(Math.min(5, liens.length));
    const rows = visibles(), filtre = Boolean(tab.cherche || tab.sport), reste = filtre ? 0 : liens.length - rows.length;
    return `${rows.length ? `${enTableau() ? C.traiter.tableauHtml(rows) : C.traiter.listeHtml(rows)}${C.traiter.legendeHtml()}` : P.phrase(T("tableau.introuvable"))}${reste > 0 ? P.petit(T("tableau.autres", { n: reste }), { "data-suite-sportifs": true }, "texte") : ""}${filtre ? `<p class="hors-ecran" role="status">${ecrire(T("tableau.trouves", { n: rows.length }))}</p>` : ""}`;
  }
  function sportifsHtml() {
    const a = C.acces(), liens = C.mesLiens("coach");
    if (!liens.length) return `${premierHtml(a)}${invitationsHtml()}`;
    return `${pauseHtml(a)}${tour() && !C.grand.matches ? C.traiter.sectionHtml() : ""}<div class="co-bloc">${tour() && !C.grand.matches ? `<div class="cm-ligne-tete"><h2 class="t-section">${ecrire(T("traiter.tous"))}</h2>${C.series.boutonHtml()}</div>` : ""}${rechercheHtml(liens)}<div data-roster-results>${resultatsHtml(liens)}</div>${C.series.barreHtml()}</div>${C.series.journalHtml()}${C.suivi.fileHtml()}${C.revue.html()}${invitationsHtml()}<div class="co-bloc">${L.outils() ? P.liste([UI.rangee({ visuel: UI.icone("copy"), titre: T("modeles.titre"), action: true, attrs: { "data-modeles": true, "aria-haspopup": "dialog" } })]) : ""}${offreHtml(a)}${C.series.offreHtml()}${P.phrase(T("pied"))}</div>`;
  }
  document.addEventListener("input", (e) => {
    const c = e.target;
    if (!(c instanceof HTMLInputElement) || !c.matches("[data-roster-query]") || C.ici().cote !== "coach" || !C.vivante()) return;
    tab.cherche = c.value.slice(0, 80);
    C.poser(document.querySelector("[data-roster-results]"), resultatsHtml(C.mesLiens("coach")));
    C.series.monter();
  });
  C.gestes["data-roster-sport"] = async () => {
    const sports = [...new Set(C.mesLiens("coach").map((l) => l.sport).filter(Boolean))].sort();
    const r = await C.choisir({ titre: T("tableau.sport"), actif: tab.sport || "tous", options: [{ id: "tous", libelle: T("tousSports") }, ...sports.map((id) => ({ id, libelle: P.nomSport(id), visuel: P.sport(id) }))] });
    if (r === null) return;
    tab.sport = r === "tous" ? "" : r;
    C.dessiner();
  };
  C.gestes["data-agir"] = (b, quoi) => {
    const id = b.dataset.pour, l = C.mesLiens("coach").find((x) => x.id === id);
    tab.touche = true;
    if (!l) return;
    if (quoi === "proposer") return void proposer(l);
    if (quoi === "decision" || !L.outils()) return void C.aller({ onglet: "sportifs", sportif: id });
    C.aller({ onglet: "messages", sportif: id });
    document.getElementById("co-message")?.focus({ preventScroll: true });
  };
  C.gestes["data-modeles"] = (b) => C.outils.ouvrirModeles(b);
  async function suivants(j = C.job()) {
    const liens = tab.ordre.map((id) => C.mesLiens("coach").find((l) => l.id === id)).filter(Boolean).slice(0, tab.montres).filter((l) => !l.paused && !L.connu(l.id)?.semaines);
    if (!liens.length) return;
    await L.parLots(liens, { j });
    if (!C.courant(j)) return;
    ordonner();
    C.dessiner();
  }
  function montrerPlus() {
    if (tour() || tab.montres >= C.mesLiens("coach").length) return;
    tab.montres += L.PREMIERS;
    C.dessiner();
    suivants().then(guetter);
  }
  C.gestes["data-suite-sportifs"] = () => { tab.touche = true; if (!tour()) return montrerPlus(); tab.entier = true; C.dessiner(); };
  /** La personne a fait défiler et la fin de la liste arrive : la suite se lit, trois sportifs à la fois. Sans geste, rien ne part. */
  let guet = null, defile = false;
  root.addEventListener("scroll", () => { if (!defile && root.scrollY > 24) { defile = true; guetter(); } }, { passive: true });
  function guetter() {
    guet?.disconnect();
    const b = defile && document.querySelector("[data-suite-sportifs]");
    if (!b || !root.IntersectionObserver) return;
    guet = new IntersectionObserver((vus) => { if (vus.some((v) => v.isIntersecting)) { guet.disconnect(); if (C.vivante()) montrerPlus(); } });
    guet.observe(b);
  }
  for (const nom of ["pointerdown", "focusin"]) document.addEventListener(nom, (e) => { if (e.target instanceof Element && e.target.closest("[data-co-tableau]")) tab.touche = true; }, true);

  /* ---------- Un sportif ---------- */
  const taches = (l) => L.connu(l.id)?.taches || null;
  function semaineHtml(l) {
    const d = L.de(l), s = d.semaines;
    if (!s) return d.pannes.semaines ? P.panne(T("bilan.panne"), { "data-relire": "semaines" }) : UI.squelette({ forme: "graphique" });
    const r = s.resume, lundi = F().weekStart(), libelles = r.minutes.map((_m, i) => T("point.semaine", { jour: P.jour(F().addDays(lundi, -7 * (r.minutes.length - 1 - i))) })), siennes = L.ensemble().prevus ? L.ensemble().prevus[l.id] || [] : taches(l)?.rows || null;
    const x = { lu: true, resume: r, vue: L.ensemble().dernieres?.[l.id], ...montree(s, siennes), refus: TB.refus(siennes) };
    return `${r.minutes.some(Boolean) ? UI.crete({ phrase: T("sportif.semaines"), minutes: r.minutes, libelles, reperes: [0, 6, 11].map((i) => ({ index: i, texte: i === 11 ? T("sportif.cetteSemaine") : P.jour(F().addDays(lundi, -7 * (11 - i))) })), format: (m) => (m ? F().duration(m) : T("tableau.rien")), tableau: false }) : P.phrase(T("sportif.sansSeance"))}
      <dl class="co-chiffres"><div><dt class="t-secondaire">${ecrire(T(x.passee ? "tableau.semainePassee" : "tableau.semaine"))}</dt><dd class="t-ligne">${ecrire(semaineDite(x))}</dd></div><div><dt class="t-secondaire">${ecrire(T("tableau.prevu"))}</dt><dd class="t-ligne">${ecrire([prevuDit(x), refusDit(x)].filter(Boolean).join(", "))}</dd></div><div><dt class="t-secondaire">${ecrire(T("tableau.derniere"))}</dt><dd class="t-ligne">${ecrire(derniere(x))}</dd></div></dl>${s.partiel ? P.phrase(T("sportif.partiel")) : ""}`;
  }
  const ligneTache = (t) => UI.rangee({ visuel: P.sport(t.sport), titre: t.title, detail: `${C.mon.etatDe(t)}, ${P.prevu(t.planned_date)}`, action: true, attrs: { "data-tache": t.id, "data-statut": t.status, "aria-haspopup": "dialog" } });
  function propositionsHtml(l) {
    const d = L.de(l), t = d.taches;
    if (!t) return P.section(T("sportif.propositions"), d.pannes.taches ? P.panne(T("seances.panne"), { "data-relire": "taches" }) : P.sablier(1));
    const rang = { proposed: 0, accepted: 0 }, rows = [...t.rows].sort((a, b) => (rang[a.status] ?? 1) - (rang[b.status] ?? 1) || b.planned_date.localeCompare(a.planned_date)), vues = toutesTaches ? rows : rows.slice(0, 4), plus = rows.length > vues.length || t.rows.length < t.total;
    return P.section(T("sportif.propositions"), `${rows.length ? P.liste(vues.map(ligneTache)) : P.phrase(T("sportif.aucuneProposition"))}${plus ? P.petit(T("seances.avant"), { "data-taches-plus": true }, "texte") : ""}`, { attrs: { "data-propositions": true } });
  }
  C.gestes["data-taches-plus"] = async (b) => { const l = C.lien(), t = l && taches(l); if (!t) return; if (!toutesTaches) { toutesTaches = true; if (t.rows.length >= t.total) return C.dessiner(); } b.disabled = true; await C.suivi.suite(l); C.dessiner(); };
  function partageesHtml(l) {
    const s = L.de(l).semaines;
    if (!s) return "";
    const rows = [...s.rows].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, RECENTES);
    return rows.length ? P.section(T("sportif.seances"), C.bilan.listeSeances(rows), { fin: UI.bouton({ libelle: T("sportif.bilan"), genre: "texte", petit: true, attrs: { "data-bilan-ouvrir": true, "aria-haspopup": "dialog" } }) }) : "";
  }
  const partageDit = (l) => [l.sport ? P.nomSport(l.sport) : T("tousSports"), T("partage.depuis", { jour: P.jour(l.since_date) })].join(", ");
  function sportifHtml(l) {
    const grand = C.grand.matches;
    if (l.paused) return `${P.phrase(T("refus.COACH_CAPACITY_PAUSED"), { "data-pause": true })}${rangeesHtml(l)}`;
    return `<section class="co-bloc" data-semaine>${semaineHtml(l)}</section>${grand ? "" : P.boutons(UI.bouton({ libelle: T("proposer.titre"), attrs: { "data-propose": true } }), C.reprise.boutonHtml(l))}${grand ? "" : C.outils.messagesHtml(l, { tout: L.de(l).tout })}${propositionsHtml(l)}${partageesHtml(l)}${C.outils.pointsHtml(l)}${rangeesHtml(l)}`;
  }
  const rangeesHtml = (l) => `<div class="co-bloc">${P.liste([
    l.paused ? "" : UI.rangee({ visuel: UI.icone("chart"), titre: T("sportif.bilan"), detail: T("sportif.bilanDetail"), action: true, attrs: { "data-bilan-ouvrir": true, "aria-haspopup": "dialog" } }),
    !l.paused && C.drapeau("screens.coachcalendar") ? UI.rangee({ visuel: UI.icone("calendar"), titre: T("calendrier.titre"), action: true, attrs: { "data-calendrier": true, "aria-haspopup": "dialog" } }) : "",
    !l.paused && C.drapeau("screens.coach_programs") ? UI.rangee({ visuel: UI.icone("layers"), titre: T("onglets.programmes"), href: C.adresse({ onglet: "programmes", sportif: l.id }) }) : "",
    UI.rangee({ visuel: UI.icone("eye"), titre: T("sportif.partage"), detail: partageDit(l), action: true, attrs: { "data-voir-etendue": true, "aria-haspopup": "dialog" } }),
  ].filter(Boolean))}${UI.bouton({ libelle: T("arreter.oui"), genre: "texte", petit: true, attrs: { "data-revoke": true } })}</div>`;
  C.gestes["data-voir-etendue"] = () => {
    const l = C.lien();
    if (l) C.feuille({ titre: T("sportif.partage"), contenu: `${P.valeurs([[T("partage.seances"), partageDit(l)], [T("partage.details"), T(l.share_details ? "partage.oui" : "partage.non")], [T("partage.notes"), T(l.share_notes ? "partage.oui" : "partage.non")], C.effortDit(l)], { "data-co-scope": true })}${P.phrase(T("sportif.choisi"))}` });
  };

  /* ---------- Proposer, réutiliser, annuler ---------- */
  /** jour : celui que la séance remplace. apres : ce qui suit l'envoi (« À traiter » retire son signal). */
  function proposer(l, copie = null, { jour = "", apres = null } = {}) {
    const nom = C.autre(l, "coach");
    const d = C.formulaire({
      titre: T("proposer.pour", { nom }), oui: T("proposer.envoyer", { nom }), dit: T("proposer.envoyee", { nom }),
      corps: `${copie ? "" : C.modeleHtml()}${P.champsSeance({ title: copie?.title || "", sport: copie?.sport || l.sport || "running", planned_date: jour > today() ? jour : today(), instructions: copie?.instructions || "" })}${P.phrase(T("proposer.aide", { nom }))}`,
      envoyer: (f, _d, j) => C.rpc("assign", { link_id: l.id, title: f.get("title"), sport: f.get("sport"), planned_date: f.get("planned_date"), instructions: f.get("instructions") }, j), apres,
    });
    d?.querySelector("form").setAttribute("data-proposer", l.id);
    if (d) C.brancherModele(d.querySelector("form"), d);
  }
  /** Partir d'un modèle : le nom, le sport et les consignes se remplissent, le coach les change. */
  C.modeleHtml = () => (L.outils() ? P.petit(T("proposer.modele"), { "data-partir-modele": true, "aria-haspopup": "dialog" }) : "");
  C.brancherModele = (f, d) => {
    f.addEventListener("click", (e) => {
      const b = e.target instanceof Element ? e.target.closest("[data-partir-modele]") : null;
      if (!(b instanceof HTMLButtonElement) || C.occupe()) return;
      C.outils.ouvrirModeles(b, (t) => {
        if (!t || !d.open) return;
        f.querySelector('[name="title"]').value = t.title || "";
        f.querySelector('[name="instructions"]').value = t.instructions || "";
        if (t.sport) P.regler(f, "sport", t.sport, P.nomSport(t.sport));
      });
    });
  };
  C.proposer = proposer;
  C.gestes["data-propose"] = () => { const l = C.lien(); if (l) proposer(l); };
  C.gestes["data-reuse"] = (b, id) => { const l = C.lien(), t = l && taches(l)?.rows.find((x) => x.id === id); b.closest("dialog")?.close(); if (t) proposer(l, t); };
  C.ouvrirTacheCoach = (_b, l, t) => {
    const enCours = ["proposed", "accepted"].includes(t.status);
    C.feuille({ titre: t.title, contenu: `<p>${P.etat(C.mon.etatDe(t), C.mon.ETATS[t.status]?.[1])}</p>${P.valeurs([[T("seance.jour"), P.majuscule(P.jourLong(t.planned_date))], [T("seance.sport"), P.nomSport(t.sport)]])}${t.instructions ? P.texteLong(t.instructions) : ""}${C.suivi.bloc(l, t)}${C.retours.bloc(l, t)}`, pied: l.paused ? "" : enCours ? UI.bouton({ libelle: T("proposer.annuler"), genre: "danger", attrs: { "data-task": t.id, "data-status": "cancelled" } }) : UI.bouton({ libelle: T("proposer.reprendre"), genre: "second", attrs: { "data-reuse": t.id } }), attrs: { "data-feuille-tache": t.id } });
  };
  C.annulerTache = (b, t) => {
    if (!t) return;
    b.closest("dialog")?.close();
    C.confirmer({ titre: T("proposer.annulerTitre"), phrase: T("proposer.annulerPhrase", { seance: t.title }), oui: T("proposer.annuler"), danger: true }, (j) => C.rpc("cancel_assignment", { id: t.id, revision: t.revision, status: "cancelled" }, j), { dit: T("proposer.annulee") });
  };

  /* ---------- Inviter ---------- */
  C.gestes["data-invite"] = async (b) => {
    const j = C.job(), { ok, valeur: r } = await C.faire(b, (jj) => C.rpc("invite", {}, jj).catch((e) => { if (e?.message === "COACH_CAPACITY") return { plein: true }; throw e; }), { relit: false, social: true });
    if (!ok) return;
    // Plus de place : les deux façons d'en retrouver une, au même endroit.
    if (r?.plein) return void C.feuille({ titre: T("invitation.plein"), contenu: `<p class="t-texte" data-places-pleines>${ecrire(T("invitation.pleinPhrase"))}</p>${P.boutons(UI.bouton({ libelle: T("places.offres"), href: "/pour-les-coachs" }))}` });
    const d = C.feuille({ titre: T("invitation.titre"), contenu: `<p class="t-texte">${ecrire(T("invitation.phrase"))}</p><div class="cm-lien"><input id="co-token" class="t-texte" readonly value="${esc(r.token)}" aria-label="${esc(T("invitation.code"))}">${UI.boutonIcone({ icone: "copy", nom: T("invitation.copier"), attrs: { "data-copier-code": true } })}</div>${P.phrase(T("invitation.fin", { jour: P.jour(r.expires_at) }))}`, pied: UI.bouton({ libelle: T("invitation.envoyer"), icone: "share", attrs: { "data-envoyer-code": true } }) });
    C.charger();
    d?.addEventListener("click", async (e) => {
      const x = e.target instanceof Element ? e.target.closest("[data-copier-code], [data-envoyer-code]") : null;
      if (!x || !C.courant(j) || !d.open) return;
      const envoyer = x.hasAttribute("data-envoyer-code") && navigator.share;
      try {
        if (envoyer) await navigator.share({ text: `${T("invitation.message")} ${r.token}` }); else await navigator.clipboard.writeText(r.token);
        if (!envoyer && C.courant(j) && d.open) UI.message({ texte: T("invitation.copie") });
      } catch (err) { if (err?.name !== "AbortError" && d.open) /** @type {HTMLInputElement} */ (d.querySelector("#co-token")).select(); }
    });
  };
  C.gestes["data-cancel-invite"] = (b, id) => C.confirmer({ titre: T("invitations.annulerTitre"), phrase: T("invitations.annulerPhrase"), oui: T("invitations.annulerOui"), danger: true }, (j) => C.rpc("cancel_invite", { id }, j), { dit: T("invitations.annulee") });

  /* ---------- L'onglet Messages ---------- */
  function conversations() {
    const e = L.ensemble(), n = (l) => Number(e.nonLus?.[l.id]) || 0;
    return [...C.mesLiens("coach")].filter((l) => !l.paused).sort((a, b) => n(b) - n(a) || C.autre(a, "coach").localeCompare(C.autre(b, "coach"), "fr")).map((l) => ({ l, n: n(l) }));
  }
  let ordreMessages = null;
  C.vider.push(() => { ordreMessages = null; });
  function conversationsHtml() {
    const rows = conversations();
    // L'ordre se fige pendant la visite : lire un message ne fait pas glisser sa ligne.
    if (L.ensemble().nonLus !== null) ordreMessages ||= rows.map((x) => x.l.id);
    if (ordreMessages) rows.sort((a, b) => ordreMessages.indexOf(a.l.id) - ordreMessages.indexOf(b.l.id));
    return rows.length ? `<ul class="cm-liste" data-conversations>${rows.map(({ l, n }) => `<li><a class="lig${l.id === C.ici().sportif ? " ici" : ""}" href="${esc(C.adresse({ onglet: "messages", sportif: l.id }))}" data-conversation="${esc(l.id)}"${l.id === C.ici().sportif ? ' aria-current="page"' : ""}>${P.portrait(C.autre(l, "coach"), "", C.autreId(l, "coach"))}<span class="c"><span class="t-ligne">${ecrire(C.autre(l, "coach"))}</span>${n ? `<span class="t-secondaire alerte">${ecrire(T("messages.nouveaux", { n }))}</span>` : ""}</span>${UI.icone("chevron", "fin")}</a></li>`).join("")}</ul>` : P.phrase(T("messages.personne"));
  }
  function messagesHtml() {
    if (!L.outils()) return P.phrase(T("messages.personne"));
    const l = C.lien();
    if (!C.grand.matches) return l ? C.outils.messagesHtml(l, { tout: true, fixe: true }) : conversationsHtml();
    return `<div class="co-deux"><div class="co-conversations">${conversationsHtml()}</div><div class="co-conversation">${l ? `<div class="cm-ligne-tete"><h2 class="t-section">${ecrire(C.autre(l))}</h2>${UI.bouton({ libelle: T("sportif.voir"), genre: "texte", petit: true, href: pageDe(l) })}</div>${C.outils.messagesHtml(l, { tout: true, fixe: true })}` : P.phrase(T("messages.choisis"))}</div></div>`;
  }

  let taille = null;
  /* ---------- L'onglet Programmes ---------- */
  const programmes = () => C.drapeau("screens.coach_programs") && !!root.TitanCoachPrograms && !!root.TitanCoachProgram;
  function programmesHtml() {
    const l = C.lien();
    if (l) return `<div data-co-place="programme"></div>${C.drapeau("screens.coach_cycle_report") ? '<div data-co-place="cycles"></div>' : ""}`;
    const liens = C.mesLiens("coach").filter((x) => !x.paused);
    return `${C.series.programmesHtml()}${C.drapeau("screens.coach_groups") ? '<div data-co-place="groupes"></div>' : ""}${P.section(T("programmes.parSportif"), liens.length ? P.liste(liens.map((x) => UI.rangee({ visuel: P.portrait(C.autre(x, "coach"), "", C.autreId(x, "coach")), titre: C.autre(x, "coach"), detail: portee(x), href: C.adresse({ onglet: "programmes", sportif: x.id }), attrs: { "data-programme-de": x.id } }))) : P.phrase(T("programmes.personne")))}`;
  }
  let programmeVu = null;
  /** Les programmes, les bilans de cycle et les groupes : chacun derrière son drapeau, revu par le serveur. */
  C.monterProgrammes = (l) => {
    const j = C.job(), mode = C.ici().cote === "coach" ? "coach" : "athlete", client = j?.client;
    if (!j) return;
    const relire = () => { if (C.courant(j)) { C.suivi.lireFile().then(C.dessiner); C.revue.lire().then(C.dessiner); if (l) L.taches(l, { force: true }).then(C.dessiner); } };
    if (l && programmes()) programmeVu = C.monter("programme", `${l.id}:${l.revision}`, (el, ok) => root.TitanCoachPrograms.mount(el, { client, link: l, links: mode === "coach" ? C.mesLiens() : [], mode, ok, onChanged: relire, C }));
    if (C.drapeau("screens.coach_cycle_report") && root.TitanCoachCycles && root.TitanCoachCycle) {
      if (mode === "athlete") C.monter("cycles-finis", "finis", (el, ok) => root.TitanCoachCycles.mount(el, { client, link: { id: "ended" }, mode, ended: true, ok, C }));
      if (l) C.monter("cycles", `${l.id}:${l.revision}`, (el, ok) => root.TitanCoachCycles.mount(el, { client, link: l, mode, ok, onChanged: relire, onPlans: () => programmeVu?.reload?.(), C }));
    }
    if (mode === "coach" && !l && C.drapeau("screens.coach_groups") && programmes() && root.TitanCoachGroups && root.TitanCoachGroup) C.monter("groupes", "groupes", (el, ok) => root.TitanCoachGroups.mount(el, { client, ok, onChanged: relire, C }));
  };

  /* ---------- La page ---------- */
  const ongletVu = () => (C.ici().onglet === "programmes" && !programmes() ? "sportifs" : C.ici().onglet);
  C.vues.coach = {
    /** Une page ouverte depuis une autre porte son nom et son retour ; à l'ordinateur, une conversation reste dans son onglet. */
    fille: () => Boolean(C.lien()) && !(ongletVu() === "messages" && C.grand.matches),
    nom: () => (!C.lien() || (ongletVu() === "messages" && C.grand.matches) ? ongletVu() : ongletVu() === "messages" ? "conversation" : "sportif"),
    titre() { return this.fille() ? C.autre(C.lien()) : T("espace"); },
    segments() {
      if (this.fille() || !C.mesLiens("coach").length) return "";
      const vues = ["sportifs", ...(programmes() ? ["programmes"] : []), ...(L.outils() ? ["messages"] : [])];
      return vues.length > 1 ? UI.segments({ nom: T("espace"), actif: ongletVu(), vues: vues.map((id) => ({ id, libelle: T(`onglets.${id}`), href: C.adresse({ onglet: id }) })) }) : "";
    },
    outils() {
      const l = C.lien(), grand = C.grand.matches;
      if (l && this.fille()) return grand && !l.paused && ongletVu() === "sportifs" ? P.boutons(C.reprise.boutonHtml(l, true), UI.bouton({ libelle: T("proposer.titre"), petit: true, attrs: { "data-propose": true } })) : ongletVu() === "messages" ? UI.boutonIcone({ icone: "chart", nom: T("sportif.voir"), href: pageDe(l) }) : "";
      if (!C.mesLiens("coach").length) return "";
      return grand ? UI.bouton({ libelle: T("inviterCourt"), icone: "userPlus", petit: true, attrs: { "data-invite": true } }) : UI.boutonIcone({ icone: "userPlus", nom: T("inviterSportif"), attrs: { "data-invite": true } });
    },
    html() {
      const o = ongletVu(), l = C.lien();
      if (C.ici().sportif && !l) return `<div role="status">${UI.vide({ phrase: T("sportif.parti"), bouton: { libelle: T("sportif.retour"), genre: "second", href: C.adresse() } })}</div>`;
      return o === "messages" ? messagesHtml() : o === "programmes" ? programmesHtml() : l ? sportifHtml(l) : sportifsHtml();
    },
    cote() {
      const l = C.lien();
      if (ongletVu() !== "sportifs") return "";
      return l ? (l.paused ? "" : C.outils.messagesHtml(l, { tout: L.de(l).tout })) : !C.ici().sportif && C.mesLiens("coach").length && tour() ? C.traiter.sectionHtml() : "";
    },
    async lire({ force, j }) {
      const l = C.lien(), o = ongletVu(), actifs = C.mesLiens("coach").filter((x) => !x.paused);
      if (l && !l.paused) {
        if (o === "programmes") return;
        const seul = o === "messages";
        await Promise.all([L.messages(l, { force, j }), ...(seul ? (C.grand.matches ? [L.commun({ j, force })] : []) : [L.points(l, { force, j }), L.taches(l, { force, j }), L.semaines(l, { force, j }), C.suivi.lire(l, { force, j }), C.retours.lire(l, { force, j })])]);
        if (!C.courant(j) || C.lien()?.id !== l.id) return;
        L.lus(l, j, { entier: seul });
        if (seul) requestAnimationFrame(() => C.outils.descendre());
        return;
      }
      if (o === "messages") return void await L.commun({ j, force });
      if (o === "programmes") return void await C.series.lire({ j });
      if (o !== "sportifs" || C.ici().sportif) return;
      if (!actifs.length) { ordonner(); tab.pret = true; return; }
      const suites = [C.suivi.lireFile({ j }), C.revue.lire({ j })];
      if (C.traiter.ouvert()) {
        await Promise.all([C.traiter.lire({ j }), C.series.lire({ j }), ...suites]);
        if (!C.courant(j) || C.traiter.ouvert()) return;
      }
      await Promise.all([L.commun({ j, force }), ...suites]);
      if (!C.courant(j)) return;
      ordonner();
      const premiers = tab.ordre.map((id) => actifs.find((x) => x.id === id)).filter(Boolean).slice(0, tab.montres);
      await L.parLots(premiers, { j, force });
      if (!C.courant(j)) return;
      ordonner();
      tab.pret = true;
      requestAnimationFrame(guetter);
    },
    monter() {
      if (ongletVu() === "programmes") C.monterProgrammes(C.lien());
      C.series.monter();
      if (taille || !root.ResizeObserver) return;
      taille = new ResizeObserver(() => { const vu = document.querySelector("[data-co-tableau]"); if (vu && C.vivante() && (vu.tagName === "TABLE") !== enTableau()) C.dessiner(); });
      taille.observe(document.getElementById("coaching"));
    },
    veiller() { if (!C.drapeau("screens.coachexport")) C.bilan.annuler(); },
  };
}))(window);
