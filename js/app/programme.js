/* TITAN · Le programme (HUMAN DESIGN III, lot L4 : PLA-04, PLA-05, PLA-08). Trois questions le créent : un sport, une date, un nombre de
   fois par semaine. Sa page a une rangée par semaine, ses étapes, et chaque changement dit ce qu'il va faire avant d'être écrit.
   Adresses : /prevoir?programme=nouveau, ?programme=<id>, ?programmes. js/core/programme.js propose, js/core/training-block.js écrit ;
   js/app/comparer.js compare deux versions, à ?comparer=<id>. */
(function (root) {
  "use strict";
  const UI = root.TitanUI;
  const { esc, ecrire, texte } = UI;
  const T = (cle, v) => texte(`programme.${cle}`, v);
  const F = () => root.TitanFormat, S = () => root.TitanSports, N = () => root.TitanNouvelle, D = () => root.TitanData, V = () => root.TitanPrevoir, W = () => root.TitanWeekPlan, P = () => root.TitanProgrammes, TB = () => root.TitanTrainingBlock;
  const NOUVEAU = "/prevoir?programme=nouveau", TOUS = "/prevoir?programmes", adresse = (id) => `/prevoir?programme=${encodeURIComponent(id)}`;
  const MESURES = ["distance", "duration", "elevation", "sessions"], DUREES = [4, 6, 8, 12];
  const date = (k) => new Date(`${k}T12:00:00`), ouvert = (v) => v.state === "active" || v.state === "upcoming";
  const jourMois = (k, court = false) => date(k).toLocaleDateString("fr-FR", { day: "numeric", month: court ? "short" : "long" }).replace(/^1 /, "1er ");
  const lundiSuivant = (today) => (W().dayIndex(today) === 0 ? today : W().addDays(W().weekOf(today), 7));
  const signe = (nom) => `<span class="sp">${UI.icone(nom)}</span>`, visuel = (id) => UI.sport({ icone: S().iconOf(id), famille: S().familyOf(id) });
  const liste = (mots) => (mots.length < 2 ? mots.join("") : `${mots.slice(0, -1).join(", ")} et ${mots[mots.length - 1]}`);
  const section = (nom, id, dedans) => (dedans ? `<section class="pr-section" aria-labelledby="${id}"><h2 class="t-section" id="${id}">${ecrire(nom)}</h2>${dedans}</section>` : "");

  /* ---------- Les mots ---------- */
  const unite = (metric, valeur) => (metric === "distance" ? F().distance(valeur) : metric === "duration" ? F().duration(valeur) : metric === "elevation" ? `${F().number(valeur)} m` : F().number(valeur));
  /** « 20 km », « 1 h 30 », « 12 séances ». */
  const but = (m) => (m.metric === "sessions" ? `${F().number(m.target)} ${T("unites.sessions")}` : unite(m.metric, m.target));
  /** Ce qu'une étape demande ; rien quand elle se coche. */
  const cible = (m) => (m.kind === "declared" ? "" : T(`cible.${m.metric}`, { valeur: m.metric === "sessions" ? but(m) : unite(m.metric, m.target), de: m.sport ? V().de(N().nomCourt(m.sport)) : "" }).trim());
  const intervalle = (lundi) => ({ du: date(lundi).getMonth() === date(W().addDays(lundi, 6)).getMonth() ? String(date(lundi).getDate()).replace(/^1$/, "1er") : jourMois(lundi, true), au: jourMois(W().addDays(lundi, 6), true) });

  /** Ce qu'un changement va faire, en une à quatre phrases. pv : l'aperçu de js/core/training-block.js. */
  function apercu(pv) {
    const change = pv.weeks.filter((w) => w.changed && w.state !== "closed"), dites = [change.length ? T("changent", { n: change.length, jour: jourMois(change[0].week) }) : T("rien")];
    const bouge = pv.milestones.filter((m) => m.before && m.after).length, perdues = pv.exceptions.filter((e) => e.state === "gone").length;
    if (bouge) dites.push(T("etapesChangent", { n: bouge }));
    if (pv.goal?.endsAfter && pv.kind !== "remove") dites.push(T("apresDate"));
    if (perdues) dites.push(T("deplacees", { n: perdues }));
    if (pv.pauses.length) dites.push(T("pauseReste"));
    return dites.map((x) => `<p class="t-texte">${ecrire(x)}</p>`);
  }

  /** La phrase d'un refus : les codes de js/core/programme.js et de js/core/training-block.js. */
  const REFUS = { IN_THE_PAST: "DATE", BAD_START: "DATE", OVERLAP: "OCCUPE", LIMIT: "LIMITE", BAD_GOAL: "BUT", TITLE_REQUIRED: "NOM", WEEK_STARTED: "COMMENCEE", BAD_LENGTH: "LONGUEUR", BAD_SHIFT: "LONGUEUR", BAD_MILESTONE: "ETAPE", MILESTONE_LIMIT: "ETAPES", MILESTONE_CLOSED: "ETAPE_FINIE" };
  function faute(e) {
    const code = String(e?.message || "");
    if (code.startsWith("PROGRAMME_")) return code.slice(10);
    return REFUS[code.replace("TRAINING_BLOCK_", "")] || "NON";
  }

  /* ---------- Créer ---------- */
  /** r : { sport, date, fois } ; o : { p, faute, logs, favoris, schedule, today }. */
  function nouveauHtml(r, { p, faute = "", logs, favoris, schedule, today }) {
    const debut = lundiSuivant(today), semaines = DUREES.find((n) => W().addDays(debut, 7 * n - 1) === r.date) || "", max = r.sport ? P().foisPossibles(schedule, r.sport) : 7;
    const question = (nom, id, dedans) => `<section class="pr-question" aria-labelledby="${id}"><h2 class="t-ligne" id="${id}">${ecrire(T(nom))}</h2>${dedans}</section>`;
    return `<form class="pr-nouveau" novalidate>${question("sport", "pr-q1", V().tuiles({ sport: r.sport }, { logs, favoris }))}
      ${question("date", "pr-q2", `<div data-semaines>${UI.choix({ nom: T("date"), actif: String(semaines), options: DUREES.map((n) => ({ id: String(n), libelle: T("court", { n }) })) })}</div>${UI.champ({ id: "pr-date", libelle: T("dateChamp"), valeur: r.date, type: "date", taille: "texte", clavier: "", attrs: { min: today, required: true } })}`)}
      ${question("fois", "pr-q3", `<div data-fois>${UI.choix({ nom: T("fois"), actif: String(p?.fois || Math.min(r.fois, Math.max(1, max))), options: Array.from({ length: Math.max(1, max) }, (_, i) => ({ id: String(i + 1), libelle: String(i + 1) })) })}</div>`)}
      <div class="pr-proposition" data-proposition aria-live="polite">${propositionHtml(p, faute, r)}</div>
      <div class="pr-fin">${UI.bouton({ libelle: T("creer"), envoi: true, inactif: !p, attrs: { "data-creer": true } })}${p ? UI.bouton({ libelle: T("regler"), genre: "second", attrs: { "data-regler": true, "aria-haspopup": "dialog" } }) : ""}</div></form>`;
  }
  function propositionHtml(p, faute, r) {
    if (!p) return `<p class="pv-erreur" data-faute>${ecrire(T(`erreurs.${faute || "NON"}`))}</p>`;
    const { start, weeks } = p.input, noms = liste(p.jours.map((i) => W().DAY_NAMES[i])), une = weeks[0].days.reduce((n, d) => n + (d?.sport === r.sport ? d.minutes || 0 : 0), 0);
    return UI.barres({
      phrase: T("bilan", { n: weeks.length, du: jourMois(start), au: jourMois(p.fin) }), detail: [T("jours", { jours: noms.charAt(0).toLocaleUpperCase("fr-FR") + noms.slice(1), duree: F().duration(une) }), p.apres ? T("apres", { nom: p.apres }) : ""].filter(Boolean).join(" "),
      valeurs: p.minutes.map((m) => m / 60), libelles: weeks.map((_, i) => T("semaine", { n: i + 1 })), reperes: reperes(weeks.length), famille: S().familyOf(r.sport), format: (x) => F().duration(Math.round(x * 60)), enCours: false,
    });
  }
  const reperes = (n) => [...new Set(n > 8 ? [0, Math.floor((n - 1) / 2), n - 1] : [0, n - 1])].map((index) => ({ index, texte: String(index + 1) }));
  const nomPropose = (r) => (r.but ? T("nomBut", { sport: N().nomCourt(r.sport), but: but(r.but) }) : T("nomDate", { sport: N().nomCourt(r.sport), jour: jourMois(r.date) }));
  const nomModele = (m) => (m.rythme === "endurance" && root.SPORTS_CONFIG?.[m.sport]?.unit !== "km" ? T("modeleLongue") : T(`modeles.${m.rythme}`));
  const modelesHtml = (o) => P().modeles(o).map((m) => UI.rangee({ visuel: visuel(m.sport), titre: nomModele(m), detail: T("modeleDetail", { sport: N().nomCourt(m.sport), n: m.semaines }), href: `${NOUVEAU}&modele=${m.rythme}`, attrs: { "data-modele": m.rythme } })).join("");

  /* ---------- La page d'un programme ---------- */
  function teteHtml(v, today) {
    const g = v.goal, ou = v.state === "removed" ? T("retire", { jour: jourMois(F().dateKey(v.removed)) }) : v.state === "finished" ? T("termine", { jour: jourMois(v.end) }) : v.currentIndex >= 0 ? T("ici", { n: v.currentIndex + 1, de: v.weeks.length }) : T("commence", { jour: jourMois(v.start) });
    const etat = !g ? "" : g.state === "reached" ? T("butFait", { jour: jourMois(g.day) }) : g.state === "passed" ? T("butPasse") : !g.date || !ouvert(v) ? "" : g.date > today ? T("reste", { n: W().daysBetween(today, g.date) }) : T("jourJ");
    // Un but sans mesure porte souvent le nom du programme, déjà en titre : il reste sa date.
    const nom = !g ? "" : g.kind !== "declared" ? but(g) : g.title === v.title ? "" : g.title, quoi = !g?.date ? nom || g?.title : nom ? T("butLe", { but: nom, jour: jourMois(g.date) }) : T("butDate", { jour: jourMois(g.date) });
    const cocher = g?.kind === "declared" && g.state !== "reached" && ouvert(v) && (!g.date || g.date <= today) || (g?.kind === "declared" && g.state === "passed" && v.state === "finished");
    return `<div class="pr-tete"><h2 class="t-section">${ecrire(ou)}</h2>${g ? `<div class="lig pr-but">${signe("target")}<span class="c"><span class="t-ligne">${ecrire(quoi)}</span>${etat ? `<span class="t-secondaire">${ecrire(etat)}</span>` : ""}</span>${cocher ? UI.bouton({ libelle: T("fait"), genre: "second", petit: true, attrs: { "data-but-fait": true } }) : ""}</div>` : ""}</div>`;
  }
  const minutesDe = (w) => w.minutes.reduce((n, m) => n + (m || 0), 0);
  function semaineHtml(v, w, today) {
    const n = w.days.filter(Boolean).length, passee = w.state !== "upcoming", libre = ouvert(v) && !passee, m = minutesDe(w);
    const mots = [T(n ? "semaineDetail" : "semaineRepos", { n, ...intervalle(w.week) }), w.kind === "report" ? T("report") : w.light ? T("allegee") : "", w.paused ? T("enPause") : ""].filter(Boolean).join(", ");
    const fait = passee && w.summary?.planned ? T("sur", { n: Math.min(w.summary.done, w.summary.planned), de: w.summary.planned }) : "";
    return UI.rangee({ titre: T("semaine", { n: w.index + 1 }), detail: mots, complement: fait || (m ? F().duration(m) : ""), href: passee ? root.TitanPlanning?.adresseSemaine(w.week, today) || `/prevoir?vue=semaine&semaine=${W().daysBetween(w.week, W().weekOf(today)) / 7}` : "", action: libre, attrs: { "data-semaine": w.index, "aria-current": w.state === "current" ? "date" : null, "aria-haspopup": libre ? "dialog" : null } });
  }
  function etapeHtml(v, m) {
    const faite = m.state === "reached" || m.state === "late", fige = !ouvert(v) || faite || m.closed;
    const etat = faite ? T(m.how === "declared" ? "faitLe" : "atteinte", { jour: jourMois(m.day) }) : m.state === "missed" ? T("passee") : [T("semaine", { n: m.index + 1 }), m.metric === "sessions" ? T("avance", { n: m.best || 0, de: m.target }) : ""].filter(Boolean).join(", ");
    const dedans = `${signe(faite ? "check" : "flag")}<span class="c"><span class="t-ligne">${ecrire(m.title)}</span><span class="t-secondaire">${ecrire([etat, m.metric && !m.title.includes(but(m)) ? cible(m) : ""].filter(Boolean).join(", "))}</span></span>`;
    const cocher = m.kind === "declared" && ouvert(v) && !faite ? UI.bouton({ libelle: T("fait"), genre: "second", petit: true, attrs: { "data-fait": m.id } }) : m.kind === "declared" && ouvert(v) && faite ? UI.bouton({ libelle: texte("commun.annuler"), genre: "texte", petit: true, attrs: { "data-pas-fait": m.id } }) : "";
    return `<div class="lig pr-etape" data-etape-id="${esc(m.id)}">${fige ? `<span class="pr-quoi">${dedans}</span>` : `<button type="button" class="pr-quoi" data-etape="${esc(m.id)}" aria-haspopup="dialog">${dedans}</button>`}${cocher}</div>`;
  }
  /** v : TitanTrainingBlock.view(). */
  function pageHtml(v, { today }) {
    const libre = ouvert(v), minutes = v.weeks.map(minutesDe), total = minutes.reduce((a, b) => a + b, 0);
    return `${teteHtml(v, today)}${v.conflict && libre ? UI.bandeau({ texte: T("deuxAppareils") }) : ""}
      ${total ? UI.barres({ phrase: T("courbe"), detail: T(new Set(v.weeks.flatMap((w) => w.days.filter(Boolean))).size > 1 ? "courbeTous" : "courbeDetail", { duree: F().duration(total) }), valeurs: minutes.map((m) => m / 60), libelles: v.weeks.map((w) => T("semaine", { n: w.index + 1 })), reperes: reperes(v.weeks.length), famille: S().familyOf(v.sports[0]), format: (x) => F().duration(Math.round(x * 60)), ici: v.currentIndex }) : ""}
      ${section(T("semaines"), "pr-semaines", `<div>${v.weeks.map((w) => semaineHtml(v, w, today)).join("")}</div>`)}
      ${section(T("etapes"), "pr-etapes", `${v.milestones.length ? `<div>${v.milestones.map((m) => etapeHtml(v, m)).join("")}</div>` : ""}${libre ? UI.bouton({ libelle: T("etapeNouvelle"), genre: "texte", icone: "plus", attrs: { "data-etape-nouvelle": true, "aria-haspopup": "dialog" } }) : ""}`)}
      ${libre ? UI.rangee({ visuel: signe("chart"), titre: T("comparer"), detail: T("comparerDetail"), action: true, attrs: { "data-comparer": true } }) : UI.bouton({ libelle: T("refaire"), attrs: { "data-refaire": true, "aria-haspopup": "dialog" } })}`;
  }
  const rangeeProgramme = (v, etat) => UI.rangee({ visuel: visuel(v.sports[0] || "running"), titre: v.title, detail: etat(v), href: adresse(v.id), attrs: { "data-programme": v.id } });
  function listeHtml(blocs, comparaisons) {
    const vifs = blocs.filter(ouvert).sort((a, b) => a.start.localeCompare(b.start)), passes = blocs.filter((v) => !ouvert(v));
    const dit = (v) => (v.state === "removed" ? T("retire", { jour: jourMois(F().dateKey(v.removed)) }) : v.state === "finished" ? T("termine", { jour: jourMois(v.end) }) : v.currentIndex >= 0 ? T("ici", { n: v.currentIndex + 1, de: v.weeks.length }) : T("commence", { jour: jourMois(v.start) }));
    const comparees = section(T("comparaisons"), "pr-comparaisons", comparaisons.map((c) => UI.rangee({ visuel: signe("chart"), titre: c.title, detail: T("bilan", { n: c.count, du: jourMois(c.start), au: jourMois(W().addDays(c.start, 7 * c.count - 1)) }), href: `/prevoir?comparer=${encodeURIComponent(c.id)}`, attrs: { "data-comparaison": c.id } })).join(""));
    if (!blocs.length) return `${UI.vide({ vue: true, phrase: T("aucun"), bouton: { libelle: texte("planning.nouveauProgramme"), href: NOUVEAU } })}${comparees}`;
    return `${section(T("enCours"), "pr-en-cours", vifs.map((v) => rangeeProgramme(v, dit)).join(""))}${comparees}${section(T("passes"), "pr-passes", passes.map((v) => rangeeProgramme(v, dit)).join(""))}`;
  }

  /* ---------- Les feuilles du programme et de la comparaison ---------- */
  const valeur = (d, id) => /** @type {HTMLInputElement | null} */ (d.querySelector(`#${id}`))?.value.trim() || "";
  const nombre = (s) => { const n = Number(String(s).replace(/\s/g, "").replace(",", ".")); return Number.isFinite(n) ? n : NaN; };
  /** La phrase d'un refus, à mettre au-dessus du bouton collé en bas : dans la forme, il la couvrait. */
  const LIGNE_REFUS = `<p class="pv-erreur" data-erreur role="alert"></p>`;
  /** Le champ refusé est marqué, relié à sa phrase, et l'écran va jusqu'à lui. */
  function marquer(d, id, phrase) {
    const p = d.querySelector("[data-erreur]"), el = /** @type {HTMLElement | null} */ (d.querySelector(`#${id}`));
    for (const x of d.querySelectorAll("[aria-invalid]")) { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-errormessage"); x.closest(".champ")?.classList.remove("e"); }
    p.id = "pr-erreur"; p.textContent = UI.insecables(phrase);
    if (el) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-errormessage", "pr-erreur"); el.closest(".champ")?.classList.add("e"); el.focus(); }
  }
  /** permis() : le compte n'a pas changé. surClic(b, d) : le bouton touché ; surChoix(nom, valeur, d) : une réponse choisie. */
  function atelier(permis) {
    let feuille = null;
    function ouvrir({ titre, contenu, pied = "", surClic = () => {}, surChoix = null, surEnvoi = null, surFin = null }) {
      const d = UI.feuille({ titre, espace: "planning", contenu, pied, surFermeture: () => { if (feuille === d) feuille = null; surFin?.(); } });
      d.classList.add("pr-feuille");
      feuille = d;
      const encore = () => { if (d.open && permis()) return true; d.close(); return false; };
      d.addEventListener("click", (e) => { const b = e.target instanceof Element ? e.target.closest("button") : null; if (b instanceof HTMLButtonElement && !b.matches("[data-fermer], [role=radio]") && encore()) surClic(b, d); });
      d.addEventListener("titan:choix", (e) => { if (encore()) surChoix?.(e.target.closest("[data-champ]")?.dataset.champ || "", /** @type {CustomEvent} */ (e).detail.choix, d); });
      d.addEventListener("submit", (e) => { e.preventDefault(); if (encore()) surEnvoi?.(d); });
      return d;
    }
    return { ouvrir, fermer: () => { if (feuille?.open) feuille.close(); } };
  }

  const api = { nouveauHtml, propositionHtml, pageHtml, listeHtml, modelesHtml, apercu, but, cible, nomPropose, faute, jourMois, intervalle, ouvert, atelier, valeur, nombre, marquer, LIGNE_REFUS, visuel, signe, section };
  root.TitanProgramme = api;
  if (typeof module !== "undefined") module.exports = api;
  if (typeof document === "undefined") return;

  /* ---------- La page ---------- */
  const zone = document.getElementById("prevoir"), h1 = document.querySelector(".asc-page-head h1"), outils = document.querySelector("[data-outils]"), retour = document.querySelector("[data-retour]");
  const q = new URLSearchParams(location.search);
  if (!zone || !["programme", "programmes"].some((x) => q.has(x))) return;
  const ou = { vue: q.has("programmes") ? "liste" : q.get("programme") === "nouveau" ? "nouveau" : "page", id: q.get("programme") || "" };
  let c = null, r = null, vus = "", occupe = false, panne = false;
  const aujourdhui = () => F().dateKey(new Date()), compte = () => D()?.owner(), prevu = () => root.state?.user?.schedule || {}, options = () => D().blockOptions();
  const courant = (x) => Boolean(x) && c === x && x.compte === compte() && x.data === D() && x.epoque === root.titanAccountTransition?.epoch && !root.titanAccountTransition?.active;
  const feuilles = atelier(() => courant(c)), { ouvrir } = feuilles;
  const contexte = () => ({ schedule: prevu(), logs: D().logs(), today: aujourdhui(), pauses: D().cadenceSettings().pauses });
  const lire = (id) => { try { return TB().view(prevu(), D().logs(), id, options()); } catch { return null; } };
  function oublier() {
    c = null; r = null;
    feuilles.fermer();
    zone.setAttribute("aria-busy", "true");
    zone.innerHTML = UI.squelette({ nombre: 4 });
    if (outils) outils.innerHTML = "";
  }
  function adopter() {
    if (courant(c)) return c;
    oublier();
    if (!compte() || root.titanAccountTransition?.active) return null;
    c = { compte: compte(), data: D(), epoque: root.titanAccountTransition?.epoch };
    // Le programme ouvert appartient au compte d'avant : le nouveau commence par sa liste.
    if (vus && vus !== c.compte && ou.vue === "page") aller("liste");
    vus = c.compte;
    return c;
  }
  function aller(vue, id = "") { ou.vue = vue; ou.id = id; history.replaceState(history.state, "", vue === "page" ? adresse(id) : vue === "nouveau" ? NOUVEAU : TOUS); }
  function depuisAdresse() {
    // Un événement peut dessiner avant le départ de la page : sans le catalogue des sports, celui qu'on fait serait inconnu.
    S()?.ensure?.();
    const o = { logs: D().logs(), favoris: root.state?.user?.favoriteSports, schedule: prevu(), today: aujourdhui() }, m = P().modeles(o).find((x) => x.rythme === q.get("modele"));
    const sport = m?.sport || V().sports("", o)[0] || "running", libres = Math.max(1, P().foisPossibles(o.schedule, sport));
    return { sport, date: m?.date || W().addDays(lundiSuivant(o.today), 41), fois: m?.fois || Math.min(3, libres), rythme: m?.rythme || "", longue: 0, but: null, nom: "" };
  }
  const calculer = () => { try { return { p: P().proposer({ ...r, titre: r.nom || nomPropose(r) }, contexte()), faute: "" }; } catch (e) { return { p: null, faute: faute(e) }; } };

  /** Le carnet n'est pas là : un squelette, puis, s'il ne vient pas, la phrase et « Réessayer ». */
  function attendre() {
    if (!panne && navigator.onLine) return;
    UI.poser(zone, root.TitanPlanning.panneHtml(false));
    zone.removeAttribute("aria-busy");
  }
  function relire() { panne = false; oublier(); void root.syncWithSupabase?.().catch(() => {}); }
  function dessiner() {
    if (!adopter()) return;
    const sansHistorique = !String(c.compte).startsWith("guest_") && root.titanCloudHistoryLoadedAt === null && !D().logs().length;
    if (sansHistorique) return attendre();
    const today = aujourdhui();
    let titre = T("nouveau"), outil = "";
    if (ou.vue === "nouveau") {
      r = r || depuisAdresse();
      const { p, faute: code } = calculer(), garde = zone.contains(document.activeElement) ? document.activeElement : null;
      if (garde?.id === "pr-date" && zone.querySelector("[data-proposition]")) majProposition(p, code);
      else UI.poser(zone, nouveauHtml(r, { p, faute: code, logs: D().logs(), favoris: root.state?.user?.favoriteSports, schedule: prevu(), today }));
    } else if (ou.vue === "liste") {
      titre = T("tous");
      outil = UI.boutonIcone({ icone: "plus", nom: texte("planning.nouveauProgramme"), href: NOUVEAU });
      UI.poser(zone, listeHtml(TB().list(prevu(), D().logs(), options()), (D().scenarios() || []).filter((s) => !s.discarded)));
    } else {
      const v = lire(ou.id);
      if (!v) { aller("liste"); UI.message({ texte: T("disparu") }); return dessiner(); }
      titre = v.title;
      outil = UI.boutonIcone({ icone: "more", nom: T("menu"), attrs: { "data-menu": true, "aria-haspopup": "dialog" } });
      UI.poser(zone, pageHtml(v, { today }));
    }
    if (h1) h1.innerHTML = ecrire(titre);
    retour?.setAttribute("href", "/prevoir");
    if (outils) UI.poser(outils, outil);
    zone.dataset.vue = "programme";
    zone.removeAttribute("aria-busy");
  }
  /** La date s'écrit chiffre par chiffre : seule la proposition se refait, le champ garde sa place. */
  function majProposition(p, code) {
    UI.poser(zone.querySelector("[data-proposition]"), propositionHtml(p, code, r));
    const b = zone.querySelector("[data-creer]");
    if (b instanceof HTMLButtonElement) b.disabled = !p;
    UI.poser(zone.querySelector("[data-semaines]"), UI.choix({ nom: T("date"), actif: String(DUREES.find((n) => W().addDays(lundiSuivant(aujourdhui()), 7 * n - 1) === r.date) || ""), options: DUREES.map((n) => ({ id: String(n), libelle: T("court", { n }) })) }));
  }

  /* ---------- Écrire ---------- */
  const refuse = (e) => { UI.message({ texte: T(`erreurs.${faute(e)}`) }); return null; };
  /** Montre ce qu'un changement va faire, puis l'écrit si la personne le veut. @returns le résultat, ou null. */
  async function changer(genre, id, args, { titre, oui, fait, phrase = "", danger = false }) {
    if (occupe || !courant(c)) return null;
    const x = c;
    let vu;
    try { vu = D().blockChange(genre, id, args); } catch (e) { return refuse(e); }
    occupe = true;
    try {
      const ok = await UI.demander({ titre, phrase, details: apercu(vu.preview).join(""), oui, danger, espace: "planning" });
      if (!ok || !courant(x)) return null;
      return garder(genre, id, args, fait);
    } finally { occupe = false; }
  }
  function garder(genre, id, args, fait) {
    let res;
    try { res = D().blockChange(genre, id, args, { confirm: true }); } catch (e) { return refuse(e); }
    UI.message({ texte: fait });
    dessiner();
    return res;
  }
  function creer() {
    const { p, faute: code } = calculer();
    if (!p) return UI.message({ texte: T(`erreurs.${code}`) });
    let res;
    try { res = D().blockChange("create", null, p.input, { confirm: true }); } catch (e) { return refuse(e); }
    r = null;
    aller("page", res.block.id);
    dessiner();
    scrollTo(0, 0);
    if (h1) { h1.tabIndex = -1; h1.focus({ preventScroll: true }); }
    UI.message({ texte: T("cree") });
  }

  /* ---------- Les feuilles ---------- */
  const mesureHtml = (m, avecCocher) => {
    const permises = MESURES.filter((x) => x !== "distance" || root.SPORTS_CONFIG?.[m.sport]?.unit === "km" || root.SPORTS_CONFIG?.[m.sport]?.unit === "m").filter((x) => x !== "elevation" || root.SPORTS_CONFIG?.[m.sport]?.unit === "km");
    return `<div data-champ="mesure">${UI.choix({ nom: T("mesure"), liste: true, cercles: !m.metric, actif: m.metric, options: [...(avecCocher ? [{ id: "declared", libelle: T("mesures.declared") }] : []), ...permises.map((id) => ({ id, libelle: T(`mesures.${id}`) }))] })}</div>`;
  };
  const cibleHtml = (m) => (m.metric && m.metric !== "declared" ? UI.champ({ id: "pr-valeur", libelle: T("valeur"), valeur: m.target ? String(m.target).replace(".", ",") : "", unite: T(`unites.${m.metric}`), clavier: m.metric === "distance" ? "decimal" : "numeric" }) : "");

  /** Régler : le rythme, la plus longue séance, un but chiffré, le nom. */
  function regler() {
    const { p } = calculer();
    if (!p) return;
    const m = { sport: r.sport, metric: r.but?.metric || "", target: r.but?.target || 0 };
    let rythme = p.rythme;
    const longue = () => (rythme === "endurance" ? UI.champ({ id: "pr-longue", libelle: T("longue"), valeur: String(r.longue || p.longue || ""), unite: "min", clavier: "numeric" }) : "");
    ouvrir({
      titre: T("reglages"),
      contenu: `<form class="pr-forme" novalidate><section aria-labelledby="pr-r1"><h3 class="t-ligne" id="pr-r1">${ecrire(T("rythme"))}</h3><div data-champ="rythme">${UI.choix({ nom: T("rythme"), liste: true, actif: rythme, options: P().rythmes(r.sport).map((id) => ({ id, libelle: T(`rythmes.${id}`) })) })}</div><div data-longue>${longue()}</div></section>
        <section aria-labelledby="pr-r2"><h3 class="t-ligne" id="pr-r2">${ecrire(T("but"))}</h3>${mesureHtml(m, false)}<div data-cible>${cibleHtml(m)}</div></section>
        ${UI.champ({ id: "pr-nom", libelle: T("nom"), valeur: r.nom, gris: nomPropose(r), taille: "texte", clavier: "", attrs: { maxlength: 80, autocomplete: "off" } })}</form>`,
      pied: `${LIGNE_REFUS}${UI.bouton({ libelle: T("valider"), attrs: { "data-valider": true } })}`,
      surChoix: (nom, id, d) => {
        if (nom === "rythme") { rythme = id; d.querySelector("[data-longue]").innerHTML = longue(); }
        else { m.metric = m.metric === id ? "" : id; m.target = 0; d.querySelector("[data-cible]").innerHTML = cibleHtml(m); }
      },
      surClic: (b, d) => { if (b.hasAttribute("data-valider")) finir(d); }, surEnvoi: (d) => finir(d),
    });
    function finir(d) {
      const duree = rythme === "endurance" ? nombre(valeur(d, "pr-longue")) : 0, combien = m.metric ? nombre(valeur(d, "pr-valeur")) : 0;
      if (rythme === "endurance" && !(duree >= 30 && duree <= 600)) return marquer(d, "pr-longue", T("erreurs.LONGUE"));
      if (m.metric && !(combien > 0)) return marquer(d, "pr-valeur", T("erreurs.BUT"));
      Object.assign(r, { rythme, longue: duree, but: m.metric ? { metric: m.metric, target: combien } : null, nom: valeur(d, "pr-nom") });
      d.close(); dessiner();
    }
  }

  /** Une semaine à venir : ses sept jours, à changer un par un ; copier une autre semaine ; la reporter. */
  function semaine(v, index) {
    const w = v.weeks[index], joursDe = (i) => (TB().latest(prevu().blocks[v.id])?.weeks[i]?.days || Array(7).fill(null)).map((d) => (d ? { ...d } : null)), nomJour = (i) => W().DAY_NAMES[i].charAt(0).toLocaleUpperCase("fr-FR") + W().DAY_NAMES[i].slice(1);
    let jours = joursDe(index);
    const lue = (d) => { const m = root.TitanPrevision.lireMesure(d); return [m.km ? F().distance(m.km) : "", d.minutes ? F().duration(d.minutes) : "", m.note].filter(Boolean).join(", "); };
    const rangs = () => jours.map((d, i) => UI.rangee({ visuel: d ? visuel(d.sport) : signe("plus"), titre: nomJour(i), detail: d ? [N().nomCourt(d.sport), lue(d)].filter(Boolean).join(", ") : T("repos"), action: true, attrs: { "data-jour": i } })).join("");
    let touchee = false;
    const d = ouvrir({
      titre: T("semaine", { n: index + 1 }),
      contenu: `<p class="t-secondaire">${ecrire(`${intervalle(w.week).du} au ${intervalle(w.week).au}`)}</p><div data-jours>${rangs()}</div>${v.weeks.length > 1 ? UI.bouton({ libelle: T("copier"), genre: "texte", icone: "copy", attrs: { "data-copier": true } }) : ""}${UI.bouton({ libelle: T("reporter"), genre: "texte", icone: "calendar", attrs: { "data-reporter": true } })}`,
      pied: UI.bouton({ libelle: T("valider"), inactif: true, attrs: { "data-valider": true } }),
      surClic: async (b, d) => {
        if (b.dataset.jour) {
          const i = Number(b.dataset.jour), avant = jours[i], m = avant ? root.TitanPrevision.lireMesure(avant) : null;
          return void V().ouvrir({ titre: nomJour(i), sansJour: true, sansRepetition: true, retirable: Boolean(avant), ...(avant ? { sport: avant.sport, minutes: avant.minutes, km: m.km, note: m.note } : { sport: v.sports[0] }),
            surChoix: (x) => { jours[i] = x ? { sport: x.sport, ...root.TitanPrevision.ecrireMesure(x) } : null; refaire(d); /** @type {HTMLElement | null} */ (d.querySelector(`[data-jour="${i}"]`))?.focus(); } });
        }
        if (b.hasAttribute("data-copier")) {
          const de = await UI.choisir({ titre: T("copier"), actif: "", espace: "planning", options: v.weeks.filter((x) => x.index !== index).map((x) => ({ id: String(x.index), libelle: T("semaine", { n: x.index + 1 }), detail: F().duration(minutesDe(x)) })) });
          if (de === null || !d.open) return;
          jours = joursDe(Number(de));
          return refaire(d);
        }
        if (b.hasAttribute("data-reporter")) { d.close(); return void changer("shift", v.id, { from: index, weeks: 1 }, { titre: T("reporter"), oui: T("reporter"), fait: T("semaineReportee") }); }
        if (b.hasAttribute("data-valider") && touchee) { d.close(); void changer("week", v.id, { index, days: jours }, { titre: T("semaine", { n: index + 1 }), oui: T("enregistrer"), fait: T("semaineModifiee") }); }
      },
    });
    function refaire(x) { touchee = true; x.querySelector("[data-jours]").innerHTML = rangs(); const b = x.querySelector("[data-valider]"); if (b instanceof HTMLButtonElement) b.disabled = false; }
    return d;
  }

  /** Une étape : un nom, une mesure ou rien à mesurer, sa semaine. */
  function etape(v, id) {
    const e = v.milestones.find((x) => x.id === id), libres = v.weeks.filter((w) => w.state !== "closed");
    if (!libres.length) return;
    const m = { sport: e?.sport || v.sports[0], metric: e ? (e.kind === "declared" ? "declared" : e.metric) : "declared", target: e?.target || 0 };
    let quand = e && libres.some((w) => w.index === e.index) ? e.index : libres[libres.length - 1].index;
    ouvrir({
      titre: T(e ? "etapeModifier" : "etapeNouvelle"),
      contenu: `<form class="pr-forme" novalidate>${UI.champ({ id: "pr-etape-nom", libelle: T("etapeNom"), valeur: e?.title || "", gris: T("etapeExemple"), taille: "texte", clavier: "", attrs: { maxlength: 80, autocomplete: "off" } })}
        <section aria-labelledby="pr-e1"><h3 class="t-ligne" id="pr-e1">${ecrire(T("mesure"))}</h3>${mesureHtml(m, true)}<div data-cible>${cibleHtml(m)}</div></section>
        <section aria-labelledby="pr-e2"><h3 class="t-ligne" id="pr-e2">${ecrire(T("etapeSemaine"))}</h3><div data-champ="semaine">${UI.choix({ nom: T("etapeSemaine"), liste: libres.length > 7, actif: String(quand), options: libres.map((w) => ({ id: String(w.index), libelle: libres.length > 7 ? T("semaine", { n: w.index + 1 }) : String(w.index + 1) })) })}</div></section></form>`,
      pied: `${LIGNE_REFUS}${UI.bouton({ libelle: T("enregistrer"), attrs: { "data-valider": true } })}${e ? UI.bouton({ libelle: T("retirerEtape"), genre: "texte", attrs: { "data-retirer": true } }) : ""}`,
      surChoix: (nom, id, d) => { if (nom === "semaine") quand = Number(id); else { m.metric = id; m.target = 0; d.querySelector("[data-cible]").innerHTML = cibleHtml(m); } },
      surClic: (b, d) => { if (b.hasAttribute("data-retirer")) { d.close(); garder("milestone", v.id, { id: e.id, remove: true }, T("etapeRetiree")); } else if (b.hasAttribute("data-valider")) finir(d); },
      surEnvoi: (d) => finir(d),
    });
    function finir(d) {
      const nom = valeur(d, "pr-etape-nom"), aCocher = m.metric === "declared", combien = aCocher ? null : nombre(valeur(d, "pr-valeur"));
      if (!nom) return marquer(d, "pr-etape-nom", T("erreurs.NOM"));
      if (!aCocher && !(combien > 0)) return marquer(d, "pr-valeur", T("erreurs.BUT"));
      const args = { ...(e ? { id: e.id } : {}), title: nom, week: quand, ...(aCocher ? { kind: "declared" } : { kind: "measure", sport: m.sport, metric: m.metric, target: combien }) };
      d.close();
      garder("milestone", v.id, args, T("etapeNotee"));
    }
  }

  async function menu(v) {
    const libre = ouvert(v), x = c, suite = v.weeks.find((w) => w.state === "upcoming");
    const choix = await UI.choisir({ titre: v.title, actif: "", espace: "planning", options: [...(libre && suite ? [{ id: "decaler", libelle: T("decaler") }] : []), { id: "refaire", libelle: T("refaire") }, ...(libre ? [{ id: "comparer", libelle: T("comparer") }] : []), { id: "historique", libelle: T("historique") }, { id: "tous", libelle: T("tous") }, { id: "nouveau", libelle: texte("planning.nouveauProgramme") }, ...(libre ? [{ id: "retirer", libelle: T("retirer") }] : [])] });
    if (!choix || !courant(x)) return;
    if (choix === "tous") return location.assign(TOUS);
    if (choix === "nouveau") return location.assign(NOUVEAU);
    if (choix === "comparer") return comparer(v);
    if (choix === "refaire") return refaire(v);
    if (choix === "historique") return void ouvrir({ titre: T("historique"), contenu: [...v.log].reverse().map((l) => UI.rangee({ titre: T(`gestes.${l.kind}`), detail: l.effect?.weeks?.length ? T("historiqueLigne", { n: l.effect.weeks.length, jour: jourMois(F().dateKey(l.at)) }) : jourMois(F().dateKey(l.at)) })).join(""), });
    if (choix === "decaler") {
      const n = await UI.choisir({ titre: T("decalerTitre"), actif: "", espace: "planning", options: [1, 2, 3, 4].filter((n) => v.weeks.length + n <= TB().MAX_WEEKS).map((n) => ({ id: String(n), libelle: T("dans", { n }) })) });
      if (n && courant(x)) await changer("shift", v.id, { from: suite.index, weeks: Number(n) }, { titre: T("decaler"), oui: T("decaler"), fait: T("decale") });
      return;
    }
    if (choix === "retirer") await changer("remove", v.id, {}, { titre: T("retirerTitre"), phrase: T("retirerTexte"), oui: T("oter"), danger: true, fait: T("retireFait") });
  }
  /** Le même programme, à partir d'un autre lundi. */
  function refaire(v) {
    const premier = TB().firstOpen(prevu(), aujourdhui());
    ouvrir({
      titre: T("refaire"),
      contenu: `<form class="pr-forme" novalidate>${UI.champ({ id: "pr-debut", libelle: T("refaireDebut"), valeur: premier, type: "date", taille: "texte", clavier: "", attrs: { min: aujourdhui() } })}${UI.champ({ id: "pr-nom", libelle: T("nom"), valeur: T("refaireNom", { nom: v.title }), taille: "texte", clavier: "", attrs: { maxlength: 80, autocomplete: "off" } })}</form>`,
      pied: `${LIGNE_REFUS}${UI.bouton({ libelle: T("creer"), attrs: { "data-valider": true } })}`, surClic: (b, d) => { if (b.hasAttribute("data-valider")) finir(d); }, surEnvoi: (d) => finir(d),
    });
    function finir(d) {
      const jour = valeur(d, "pr-debut");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(jour)) return marquer(d, "pr-debut", T("erreurs.DATE"));
      let res;
      try { res = D().blockChange("duplicate", v.id, { start: W().weekOf(jour) < premier ? premier : W().weekOf(jour), title: valeur(d, "pr-nom") }, { confirm: true }); } catch (e) { return marquer(d, "pr-debut", T(`erreurs.${faute(e)}`)); }
      d.close();
      aller("page", res.block.id); dessiner(); scrollTo(0, 0);
      UI.message({ texte: T("refait") });
    }
  }
  const comparer = (v) => location.assign(`/prevoir?comparer=nouveau&de=${encodeURIComponent(v.id)}`);

  zone.addEventListener("titan:choix", (e) => {
    const id = /** @type {CustomEvent} */ (e).detail.choix, dans = (s) => e.target instanceof Element && e.target.closest(s);
    if (ou.vue !== "nouveau" || !r || !adopter()) return;
    if (dans("[data-semaines]")) r.date = W().addDays(lundiSuivant(aujourdhui()), 7 * Number(id) - 1);
    else if (dans("[data-fois]")) r.fois = Number(id);
    else sport(id);
    const partie = dans("[data-semaines]") ? "[data-semaines]" : dans("[data-fois]") ? "[data-fois]" : ".pr-question";
    dessiner();
    /** @type {HTMLElement | null} */ (zone.querySelector(`${partie} [data-choix="${CSS.escape(id)}"]`))?.focus();
  });
  // Un autre sport : le rythme et le but choisis pour le premier n'ont plus de sens.
  function sport(id) { Object.assign(r, { sport: id, rythme: "", longue: 0, but: null }); }
  zone.addEventListener("input", (e) => { if (e.target instanceof HTMLInputElement && e.target.id === "pr-date" && r && adopter()) { r.date = e.target.value; const { p, faute: code } = calculer(); majProposition(p, code); } });
  zone.addEventListener("submit", (e) => { e.preventDefault(); if (adopter()) creer(); });
  document.addEventListener("click", (e) => {
    const b = e.target instanceof Element ? e.target.closest("[data-relire], [data-tous], [data-regler], [data-semaine], [data-etape], [data-etape-nouvelle], [data-fait], [data-pas-fait], [data-but-fait], [data-comparer], [data-refaire], [data-menu]") : null;
    if (!(b instanceof HTMLButtonElement) || !(zone.contains(b) || outils?.contains(b)) || !adopter()) return;
    const d = b.dataset, a = (x) => x in d;
    if (a("relire")) return relire();
    if (a("tous")) return void N().tous({ choisir: (id) => { if (!adopter()) return; sport(id); dessiner(); } });
    if (a("regler")) return regler();
    const v = lire(ou.id);
    if (!v) return dessiner();
    if (a("semaine")) return void semaine(v, Number(d.semaine));
    if (a("etapeNouvelle")) return etape(v, "");
    if (a("etape")) return etape(v, d.etape);
    if (a("fait")) return void garder("declare", v.id, { milestone: d.fait, done: true }, T("note"));
    if (a("pasFait")) return void garder("declare", v.id, { milestone: d.pasFait, done: false }, T("note"));
    if (a("butFait")) return void garder("declare", v.id, { goal: true, done: true }, T("note"));
    if (a("comparer")) return comparer(v);
    if (a("refaire")) return refaire(v);
    if (a("menu")) return void menu(v);
  });

  root.addEventListener("titan:account-changing", oublier);
  root.addEventListener("titan:history-error", () => { panne = true; });
  for (const ev of ["titan:account-changed", "titan:history-updated", "titan:history-error", "pageshow"]) root.addEventListener(ev, () => dessiner());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) dessiner(); });
  const partir = () => { S()?.ensure?.(); dessiner(); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => setTimeout(partir, 0)); else setTimeout(partir, 0);
})(typeof window === "undefined" ? globalThis : window);
