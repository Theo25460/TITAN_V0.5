/* TITAN · Les sorties et les séances proposées (mission N8 ; HUMAN DESIGN III, lot L6). Une sortie : un lieu, une heure, un parcours, une
   allure annoncée, un nombre de places. Le lieu exact ne se montre qu'aux personnes qui viennent ; ensuite, chacun associe sa séance.
   Une séance proposée arrive chez l'autre, qui accepte ou non : acceptée, elle entre dans son planning. Demandé avec js/app/commune.js. */
(function (root) {
  "use strict";
  const C = root.TitanCommunaute, G = root.TitanCommune, UI = root.TitanUI, K = root.TitanCordeeCommune;
  if (!C || !G || !UI || !K) return;
  const { rpc, faire, gestes, formes, portrait } = C;
  const { esc, ecrire } = UI;
  const { bouton, DIALOGUE } = G;
  const T = (cle, v) => UI.texte(`commune.sorties.${cle}`, v), P = (cle, v) => UI.texte(`commune.proposer.${cle}`, v);
  const F = () => root.TitanFormat, SP = () => root.TitanSports;
  const tableau = (r) => (Array.isArray(r) ? r : []);
  const lu = G.lire("titan_outings_v1", tableau), propose = G.lire("titan_proposals_v1", tableau);
  const mesParcours = G.lire("titan_routes_v1", tableau, { params: () => ({ p_limit: 100 }) });

  /* ---------- Les mots ---------- */
  const majuscule = (s) => s.charAt(0).toLocaleUpperCase("fr-FR") + s.slice(1);
  const minuscule = (s) => (/^\p{Lu}{2}/u.test(s) ? s : s.charAt(0).toLocaleLowerCase("fr-FR") + s.slice(1));
  const cle = (d) => F().dateKey(new Date(d));
  /** « aujourd'hui », « demain », « dimanche », sinon « dimanche 10 janvier ». */
  function jourDit(k) {
    const n = Math.round((Date.parse(`${k}T12:00:00`) - Date.parse(`${cle(Date.now())}T12:00:00`)) / 86400000), d = new Date(`${k}T12:00:00`);
    if (n === 0) return T("aujourdhui");
    if (n === 1) return T("demain");
    return d.toLocaleDateString("fr-FR", n > 1 && n < 7 ? { weekday: "long" } : { weekday: "long", day: "numeric", month: "long" }).replace(/ 1 /, " 1er ");
  }
  const heure = (iso) => { const d = new Date(iso), m = d.getMinutes(); return T("heure", { h: d.getHours(), m: m ? String(m).padStart(2, "0") : "" }).trim(); };
  const quand = (s) => majuscule(`${jourDit(cle(s.startsAt))}, ${heure(s.startsAt)}`);
  const sport = (id) => SP()?.label?.(id) || id;
  const visuel = (id) => UI.sport({ icone: SP()?.iconOf?.(id), famille: SP()?.familyOf?.(id) });
  const allure = (id) => T(`allure.${id}`);
  /** La distance que dit le serveur, comptée sur la partie visible du parcours. */
  const environ = (metres) => (metres ? `≈ ${F().distance(metres / 1000)}` : ""), km = (s) => environ(s.distanceM);
  const prenoms = (gens) => gens.map((p) => C.prenom(p.name));
  /** « Lina et Noé viennent. » L'hôte vient toujours. */
  function venus(s) {
    const gens = [...(s.mine ? [] : s.host ? prenoms([s.host]) : []), ...prenoms(s.people || [])];
    if (s.me === "going" || s.mine) return gens.length ? T(gens.length > 1 ? "viennentAvec" : "vientAvec", { noms: G.enumerer(gens) }) : T("personneEncore");
    return gens.length ? T(gens.length > 1 ? "viennent" : "vient", { noms: G.enumerer(gens) }) : "";
  }
  const titre = (s) => T("titre", { sport: sport(s.sport), lieu: s.area });
  const vivante = (s) => !s.cancelled && !s.over;
  const aVenir = () => (lu.valeur() || []).filter((s) => vivante(s) && !s.started);
  const trouver = (id) => (lu.valeur() || []).find((s) => s.id === id) || null;
  const href = (s) => `/social?vue=sortie&id=${encodeURIComponent(s.id)}`;

  /* ---------- La prochaine sortie, et toutes les autres ---------- */
  /** Une sortie ne part que vers des relations acceptées : sans relation, rien à proposer. */
  const relations = () => (C.donnees()?.friends || []).length > 0;
  function prochaineHtml({ proposer = false } = {}) {
    // Une sortie qui attend ma réponse passe devant celle où je vais déjà.
    const liste = aVenir(), s = liste.find((x) => x.me === "invited" && x.left > 0) || liste[0];
    if (!s) return proposer && relations() ? bouton(T("proposer"), "so-proposer", { genre: "second", attrs: { ...DIALOGUE, "data-cordee": "true" } }) : "";
    const libre = s.me === "invited" && s.left > 0;
    return `<section class="cv-sortie" data-sortie="${esc(s.id)}"><a href="${href(s)}"><h2 class="t-section">${ecrire(quand(s))}</h2><p class="t-texte">${ecrire([titre(s), km(s)].filter(Boolean).join(", "))}. ${ecrire(venus(s))}</p></a>${libre ? bouton(T("jyVais"), "so-aller", { genre: "second", attrs: { "data-id": s.id } }) : ""}</section>`;
  }
  const rangee = (s) => UI.rangee({ visuel: visuel(s.sport), titre: quand(s), detail: s.cancelled ? T("annulee") : `${titre(s)}${s.me === "invited" ? `, ${T("attendReponse")}` : ""}`, href: href(s), attrs: { "data-sortie-rangee": s.id } });
  /** Dans Clubs. Sans relation, la section attend. */
  function sectionHtml() {
    const liste = (lu.valeur() || []).filter((s) => !s.over && (!s.cancelled || s.me === "going")), seul = !relations();
    if (!lu.lue() || (seul && !liste.length)) return "";
    return `<section class="cm-vues" aria-labelledby="so-titre"><h2 class="t-section" id="so-titre">${ecrire(T("nom"))}</h2>${liste.length ? `<div class="cm-liste">${liste.slice(0, 2).map(rangee).join("")}</div>` : ""}<div class="cm-boutons">${seul ? "" : bouton(T("proposer"), "so-proposer", { genre: "second", attrs: DIALOGUE })}${liste.length > 2 ? bouton(T("toutes", { n: liste.length }), "so-toutes", { genre: "texte", petit: true, attrs: DIALOGUE }) : ""}</div></section>`;
  }
  gestes["so-toutes"] = () => C.feuille({ titre: T("nom"), html: () => `<div class="cm-liste">${(lu.valeur() || []).filter((s) => !s.over).map(rangee).join("")}</div>` });

  /* ---------- La page d'une sortie ---------- */
  const agir = (b, s, action, { dit = "", log = null, social = false } = {}) => faire(b, (j) => rpc("titan_outing_act_v1", { p_outing: s, p_action: action, p_log: log }, j), { relire: false, dit, social })
    .then(async (r) => { if (r.ok) lu.poser(r.valeur); else if (!r.ferme && navigator.onLine) await lu.demander(true); C.redessinerFeuilles(); C.dessiner(); return r; });
  /** Le parcours : son dessin, le nord en haut, puis le départ, l'arrivée, le sens et la distance. Un tracé rond ou haut laisse la place aux mots
      à côté de lui. plan : le nom de ce parcours, quand la carte de N4 peut prendre la place du dessin. */
  function dessin(line, { metres = 0, plan = "" } = {}) {
    let t = K.tracer(line, 360, 200), large = 360;
    if (!t) return "";
    if (t.rapport < 1.35) { t = K.tracer(line, 200, 200); large = 200; }
    const d = environ(metres) || F().distance(t.metres / 1000), dit = t.arrivee ? d : T("boucle", { distance: d }), cle = (nom) => `<li class="${nom}">${ecrire(T(nom))}</li>`;
    return `<figure class="cv-trajet${large === 200 ? " rond" : ""}"${plan ? ` data-plan="${esc(plan)}"` : ""}><svg class="cv-parcours" viewBox="0 0 ${large} 200" role="img" aria-label="${esc(`${T("dessin")}, ${dit}`)}">${t.lignes.map((l) => `<polyline points="${l}"/>`).join("")}${t.sens.map((f) => `<path class="fleche" d="M-3.5-4.5 4 0-3.5 4.5" transform="translate(${f.x} ${f.y}) rotate(${f.angle})"/>`).join("")}${t.arrivee ? `<circle class="arrivee" cx="${t.arrivee.x}" cy="${t.arrivee.y}" r="5"/>` : ""}<circle class="depart" cx="${t.depart.x}" cy="${t.depart.y}" r="6"/></svg><figcaption><p class="t-ligne">${ecrire(dit)}</p><ul class="t-secondaire">${cle("depart")}${t.arrivee ? cle("arrivee") : ""}${t.sens.length ? cle("sens") : ""}</ul></figcaption></figure>`;
  }

  /* La carte de N4 (« screens.carte ») prend la place du dessin quand elle est ouverte : le même tracé, posé sur le fond de TITAN, avec ses
     kilomètres. Elle ne se charge que pour une sortie où l'on va ; sans réseau ou sans hébergeur, son propre dessin reste. */
  const fichier = (nom, champs) => new Promise((ok, non) => { const x = Object.assign(document.createElement(nom), champs); x.onload = ok; x.onerror = () => { x.remove(); non(new Error("fichier")); }; document.head.append(x); });
  const carteOuverte = () => ["screens.routes", "screens.gps"].some((n) => root.titanFlags?.enabled?.(n, false)) && root.titanFlags.enabled("screens.carte", false) === true;
  let outils = null, posee = null; // { cle, hote, plan }
  const outilsCarte = () => (outils ||= [["TitanGpsEngine", "/js/core/gps-engine.js?v=1"], ["TitanGpsNav", "/js/core/gps-nav.js?v=1"], ["TitanCarteSortie", "/js/core/carte-sortie.js?v=1"], ["TitanPlan", "/js/app/carte-plan.js?v=1"]]
    .reduce((avant, [nom, src]) => avant.then(() => (root[nom] ? null : fichier("script", { src }))), document.querySelector("link[data-carte]") ? Promise.resolve() : fichier("link", { rel: "stylesheet", href: "/css/titan/carte.css?v=1" }).then(() => null))
    .catch((e) => { outils = null; throw e; }));
  const oublierPlan = () => { posee?.plan?.detruire(); posee = null; };
  /** Après chaque dessin de l'écran : la carte déjà ouverte revient à sa place, sans se recharger. */
  async function poserPlan() {
    const cadre = /** @type {HTMLElement|null} */ (document.querySelector("#communaute .cv-trajet[data-plan]")), s = cadre ? trouver(cadre.dataset.plan) : null;
    if (!cadre || !s || !carteOuverte()) { if (posee && !cadre) oublierPlan(); return; }
    const cle = `${s.id} ${JSON.stringify(s.line)}`;
    if (posee?.cle !== cle) {
      oublierPlan();
      const hote = document.createElement("div"); hote.className = "cv-plan"; hote.append(document.createElement("div"));
      const moi = posee = { cle, hote, plan: /** @type {any} */ (null) };
      try { await outilsCarte(); } catch { if (posee === moi) posee = null; return; }
      if (posee !== moi) return;
      const C4 = root.TitanCarteSortie, suite = C4.suite({ segs: s.line.segs.map((g) => g.map(([a, b]) => ({ lat: a / 1e5, lon: b / 1e5 }))), laps: [], pauses: [] }), ici = document.querySelector("#communaute .cv-trajet[data-plan]");
      if (!suite || !ici) return oublierPlan();
      ici.querySelector(".cv-parcours")?.before(hote);
      const t = K.tracer(s.line, 360, 200), bout = (p, genre) => ({ lat: p.lat, lon: p.lon, genre, texte: "" });
      const plan = moi.plan = root.TitanPlan.creer(/** @type {HTMLElement} */ (hote.firstElementChild), { suite, nom: ici.querySelector(".cv-parcours")?.getAttribute("aria-label") || T("dessin"), interactif: false, marge: { top: 32, right: 32, bottom: 32, left: 32 } });
      plan.peindre(suite.tronc.map(([de, a]) => ({ de, a, niveau: C4.NIVEAUX / 2 })));
      plan.reperes([...C4.bornes(suite).map((b) => ({ ...b, genre: "borne", texte: String(b.km) })), ...(t.arrivee ? [bout(suite.points.at(-1), "bout fin")] : []), bout(suite.points[0], "bout")]);
      void plan.fond();
    } else if (posee.plan && !cadre.contains(posee.hote)) cadre.querySelector(".cv-parcours")?.before(posee.hote);
    document.querySelector("#communaute .cv-trajet[data-plan]")?.classList.toggle("sur-carte", Boolean(posee?.plan));
  }
  root.addEventListener("titan:community-updated", () => { void poserPlan(); });
  root.addEventListener("titan:flags-updated", () => { void poserPlan(); });
  /** Mes séances confirmées faites autour de l'heure de la sortie. */
  const candidates = (s) => (root.state?.history || []).filter((l) => /^[0-9a-f-]{36}$/.test(String(l?.id)) && (!l.syncStatus || l.syncStatus === "confirmed") && Date.parse(l.date) >= Date.parse(s.startsAt) - 7200000 && Date.parse(l.date) <= Date.parse(s.startsAt) + 86400000);
  const seance = (l) => `${sport(l.sport)}, ${F().time(l.date).replace(/^0/, "")}`;
  function suiteHtml(s) {
    if (s.linked) return `<p class="t-texte">${ecrire(T("associee"))}</p>${s.linkedCount > 1 ? `<p class="t-secondaire">${ecrire(T("associees", { n: s.linkedCount }))}</p>` : ""}${bouton(T("dissocier"), "so-dissocier", { genre: "texte", petit: true, attrs: { "data-id": s.id } })}`;
    const siennes = candidates(s);
    return `<h2 class="t-section">${ecrire(T("associer"))}</h2>${siennes.length ? `<div class="cm-liste">${siennes.map((l) => UI.rangee({ visuel: visuel(l.sport), titre: seance(l), action: true, chevron: false, attrs: { "data-geste": "so-associer", "data-id": s.id, "data-log": l.id } })).join("")}</div>` : `<p class="t-texte">${ecrire(T("aucuneSeance"))}</p>${bouton(T("noter"), "", { genre: "second", href: `/training?sport=${encodeURIComponent(s.sport)}` })}`}`;
  }
  function pageHtml({ id }) {
    const s = trouver(id);
    if (!lu.lue()) return lu.panne() ? C.enPanne(T("erreur"), "commune") : UI.squelette({ nombre: 4 });
    if (!s) return UI.vide({ phrase: UI.texte("commune.refus.OUTING_NOT_FOUND"), bouton: { libelle: T("nom"), genre: "second", href: "/social?vue=clubs" } });
    const vient = s.mine || s.me === "going", avant = !s.started && !s.cancelled, change = vient && !s.mine && avant && (s.changed || []).length && Date.now() - Date.parse(s.changedAt) < 7 * 86400000;
    const faits = [F().duration(s.minutes), km(s), minuscule(allure(s.pace))].filter(Boolean).join(", "), gens = [...(s.host ? [s.host] : []), ...(s.people || [])], attendent = (s.guests || []).filter((g) => g.status === "invited");
    const reponse = s.cancelled ? `<p class="t-texte" role="status">${ecrire(T("annulee"))}</p>` : !avant ? "" : s.mine ? `<div class="cm-boutons">${bouton(T("modifier"), "so-modifier", { genre: "second", attrs: { "data-id": s.id, ...DIALOGUE } })}${bouton(T("annuler"), "so-annuler", { genre: "texte", attrs: { "data-id": s.id } })}</div>`
      : s.me === "going" ? `<div class="cm-panne"><p class="t-texte">${ecrire(T("tuViens"))}</p>${bouton(T("plusLibre"), "so-refuser", { genre: "second", petit: true, attrs: { "data-id": s.id } })}</div>`
        : s.left > 0 ? `<div class="cm-boutons">${bouton(T("jyVais"), "so-aller", { attrs: { "data-id": s.id } })}${bouton(T("pasCetteFois"), "so-refuser", { genre: "second", attrs: { "data-id": s.id } })}</div>` : `<p class="t-texte">${ecrire(UI.texte("commune.refus.OUTING_FULL"))}</p>`;
    return `<article class="cv-page" data-sortie-page="${esc(s.id)}"><div class="cv-entree"><p class="t-section">${ecrire(quand(s))}</p><p class="t-texte">${ecrire(`${s.area}. ${faits}.`)}</p>${change ? `<p class="t-texte cv-change" role="status">${ecrire(T("change", { quoi: G.enumerer(s.changed.map((x) => T(`changement.${x}`))) }))}</p>` : ""}</div>
      ${dessin(s.line, { metres: s.distanceM, plan: s.id })}
      ${vient && s.place ? `<section aria-labelledby="so-lieu"><h2 class="t-ligne" id="so-lieu">${ecrire(T("rendezVous"))}</h2><p class="t-texte" data-lieu>${ecrire(s.place)}</p>${s.note ? `<p class="t-texte">${ecrire(s.note)}</p>` : ""}</section>` : s.cancelled ? "" : `<p class="t-secondaire">${ecrire(T(s.hasRoute ? "lieuEtParcoursApres" : "lieuApres"))}</p>`}
      ${reponse}
      ${s.started && vient && !s.cancelled ? `<section>${suiteHtml(s)}</section>` : ""}
      <section aria-labelledby="so-gens"><h2 class="t-ligne" id="so-gens">${ecrire(T("quiVient"))}</h2><ul class="cv-gens">${gens.map((p) => `<li>${portrait(G.visage(p), "petit")}<span class="t-texte">${ecrire(`${G.nomDe(p)}${p.id === s.host?.id ? `, ${T("propose")}` : ""}`)}</span></li>`).join("")}${s.me === "going" && !s.mine ? `<li>${portrait(C.moiMeme(), "petit")}<span class="t-texte">${ecrire(C.T("toi"))}</span></li>` : ""}</ul>${avant && s.left > 0 ? `<p class="t-secondaire">${ecrire(T("places", { n: s.left }))}</p>` : ""}${attendent.length ? `<p class="t-secondaire">${ecrire(T("attendent", { noms: G.enumerer(prenoms(attendent)) }))}</p>` : ""}</section>
      ${s.mine ? "" : C.signalerRangee("sortie", s.id)}</article>`;
  }
  C.signalables.sortie = (id) => { const s = trouver(id); return s && !s.mine ? [{ type: "outing", id }, { type: "profile", id: s.host?.id, nom: s.host?.name }] : []; };
  gestes["so-aller"] = (b) => agir(b, b.dataset.id, "going", { dit: T("tuViens"), social: true });
  gestes["so-refuser"] = async (b) => { const { ok } = await agir(b, b.dataset.id, "declined", { dit: T("prevenue") }); if (ok && C.ici().vue === "sortie") C.aller("clubs", "", { remplacer: true }); };
  gestes["so-annuler"] = async (b) => { const id = b.dataset.id; if ((await UI.demander({ danger: true, titre: T("annulerTitre"), phrase: T("annulerPhrase"), oui: T("annuler") })) === true) void agir(null, id, "cancel", { dit: T("annulee") }); };
  gestes["so-associer"] = (b) => agir(b, b.dataset.id, "link", { log: b.dataset.log, dit: T("associee") });
  gestes["so-dissocier"] = (b) => agir(b, b.dataset.id, "link");

  /* ---------- Proposer une sortie, ou la changer ---------- */
  /** Les sports à portée de main : les miens d'abord, puis ceux qu'on fait dehors à plusieurs. */
  function siens(actif) {
    const n = new Map();
    for (const l of (root.state?.history || []).slice(0, 80)) if (root.SPORTS_CONFIG?.[l?.sport]) n.set(l.sport, (n.get(l.sport) || 0) + 1);
    const liste = [...new Set([...[...n].sort((a, b) => b[1] - a[1]).map(([id]) => id), ...(root.state?.user?.favoriteSports || []), "running", "hiking", "cycling", "trail", "climbing"])].filter((id) => root.SPORTS_CONFIG?.[id]).slice(0, 5);
    return actif && !liste.includes(actif) ? [actif, ...liste.slice(0, 4)] : liste;
  }
  const puces = (nom, options, actif, geste) => `<div class="cm-groupe"><p class="t-secondaire">${ecrire(nom)}</p><div class="puces" role="group" aria-label="${esc(nom)}">${options.map((o) => UI.filtre({ libelle: o.libelle, actif: String(o.id) === String(actif), attrs: { "data-geste": geste, "data-id": o.id } })).join("")}</div></div>`;
  const sportHtml = (actif, geste) => puces(T("sport"), [...siens(actif).map((id) => ({ id, libelle: sport(id) })), { id: "autre", libelle: T("autreSport") }], actif, geste);
  const tousLesSports = () => UI.choisir({ titre: T("sport"), options: Object.keys(root.SPORTS_CONFIG || {}).map((id) => ({ id, libelle: sport(id) })).sort((x, y) => x.libelle.localeCompare(y.libelle, "fr")) });
  /** Un sport choisi : une puce, ou la liste entière. */
  async function choisirSport(b, poser) { const id = b.dataset.id === "autre" ? await tousLesSports() : b.dataset.id; if (id) poser(id); }
  const DUREES = [30, 60, 90, 120, 180, 300];
  const durees = (v) => (DUREES.includes(v) ? DUREES : [...DUREES, v].sort((a, b) => a - b)).map((n) => ({ id: n, libelle: F().duration(n) }));
  const deux = (n) => String(n).padStart(2, "0"), dans = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return cle(d); };
  let n = {};
  const redessiner = () => C.redessinerFeuilles();
  gestes["so-sport"] = (b) => choisirSport(b, (id) => { n.sport = id; redessiner(); });
  gestes["so-duree"] = (b) => { n.minutes = Number(b.dataset.id); redessiner(); };
  gestes["so-allure"] = (b) => { n.pace = b.dataset.id; redessiner(); };
  gestes["so-places"] = (b) => { n.seats = Math.min(20, Math.max(1, n.seats + Number(b.dataset.pas))); redessiner(); };
  gestes["so-ami"] = (b) => { if (n.amis.has(b.dataset.id)) n.amis.delete(b.dataset.id); else n.amis.add(b.dataset.id); redessiner(); };
  gestes["so-parcours"] = async () => {
    const liste = mesParcours.valeur() || [], id = await UI.choisir({ titre: T("parcours"), actif: n.route || "aucun", options: [{ id: "aucun", libelle: T("sansParcours") }, ...liste.map((r) => ({ id: r.id, libelle: r.name || T("parcoursDu", { jour: G.jourLong(r.startedAt) }), note: [sport(r.sport), F().distance(Number(r.distanceM) / 1000)].join(", ") }))] });
    if (!id) return;
    n.route = id === "aucun" ? null : id; n.routeTouchee = true;
    redessiner();
  };
  function formulaire() {
    const amis = C.donnees()?.friends || [], parcours = mesParcours.valeur() || [], choisi = parcours.find((r) => r.id === n.route);
    const ligneDe = (id, libelle, valeur, max, gris = "") => UI.champ({ id: `so-${id}`, libelle, valeur, gris, taille: "texte", clavier: "text", attrs: { name: id, maxlength: max } });
    const avec = n.id ? "" : `<div class="cm-groupe"><p class="t-secondaire">${ecrire(T("avecQui"))}</p><div class="puces" role="group" aria-label="${esc(T("avecQui"))}">${amis.map((f) => UI.filtre({ libelle: C.prenom(f.name), actif: n.amis.has(f.id), attrs: { "data-geste": "so-ami", "data-id": f.id, "aria-label": f.name } })).join("")}</div></div>`;
    return `<form class="cm-forme" data-forme="so-sortie" novalidate>${sportHtml(n.sport, "so-sport")}
      <div class="cm-deux">${UI.champ({ id: "so-date", libelle: T("jour"), type: "date", taille: "texte", valeur: n.date, attrs: { name: "date", min: dans(0), max: dans(K.REGLES.sortieJours - 1) } })}${UI.champ({ id: "so-heure", libelle: T("heureChamp"), type: "time", taille: "texte", valeur: n.heure, attrs: { name: "heure", step: 300 } })}</div>
      ${puces(T("duree"), durees(n.minutes), n.minutes, "so-duree")}${puces(T("allureTitre"), K.ALLURES.map((id) => ({ id, libelle: allure(id) })), n.pace, "so-allure")}
      ${ligneDe("lieu", T("secteur"), n.area, 60, T("secteurGris"))}${ligneDe("precis", T("lieuPrecis"), n.place, 120, T("lieuPrecisGris"))}
      <div class="cm-liste">${parcours.length || n.garde ? UI.rangee({ titre: T("parcours"), detail: choisi ? choisi.name || T("parcoursDu", { jour: G.jourLong(choisi.startedAt) }) : n.garde && !n.routeTouchee ? T("parcoursGarde") : T("sansParcours"), action: true, attrs: { "data-geste": "so-parcours", ...DIALOGUE } }) : ""}<div class="lig"><span class="c"><span class="t-ligne">${ecrire(T("placesTitre"))}</span></span>${UI.boutonIcone({ icone: "minus", nom: C.T("placeMoins"), attrs: { "data-geste": "so-places", "data-pas": "-1" } })}<output class="t-chiffre-rangee" aria-label="${esc(T("placesTitre"))}">${n.seats}</output>${UI.boutonIcone({ icone: "plus", nom: C.T("placePlus"), attrs: { "data-geste": "so-places", "data-pas": "1" } })}</div></div>
      ${avec}${ligneDe("note", T("note"), n.note, 200)}${C.REFUS}${UI.bouton({ libelle: T(n.id ? "enregistrer" : "envoyer"), envoi: true })}<p class="t-secondaire">${ecrire(T("lieuPrive"))}</p></form>`;
  }
  const ouvrir = () => { void mesParcours.demander().then(redessiner); return C.feuille({ titre: T(n.id ? "modifier" : "proposer"), attrs: { "data-sortie-forme": "" }, html: () => (n.id && !trouver(n.id) ? null : formulaire()) }); };
  /** Depuis la page du groupe, les relations qui en font partie sont déjà choisies ; une personne au refuge ne l'est pas. */
  const compagnons = () => (G.cordee()?.members || []).filter((m) => !m.me && !m.resting && C.connue(m.id)).map((m) => m.id);
  gestes["so-proposer"] = (b) => {
    const demain = new Date(); demain.setDate(demain.getDate() + ((6 - demain.getDay() + 7) % 7 || 7));
    n = { id: null, sport: siens("")[0] || "running", date: cle(demain), heure: "09:00", minutes: 120, pace: "tranquille", area: "", place: "", note: "", seats: 4, amis: new Set(b.dataset.qui ? [b.dataset.qui] : b.dataset.cordee === "true" ? compagnons() : []), route: null };
    ouvrir();
  };
  gestes["so-modifier"] = (b) => {
    const s = trouver(b.dataset.id), d = new Date(s?.startsAt);
    if (!s) return;
    n = { id: s.id, sport: s.sport, date: cle(d), heure: `${deux(d.getHours())}:${deux(d.getMinutes())}`, minutes: s.minutes, pace: s.pace, area: s.area, place: s.place, note: s.note || "", seats: s.seats, amis: new Set(), route: null, garde: s.hasRoute, routeTouchee: false };
    ouvrir();
  };
  formes["so-sortie"] = async (f, champ) => {
    const ligne = f.querySelector("[data-erreur]"), le = new Date(`${champ("date")}T${champ("heure") || "00:00"}`), refus = (id, phrase) => { ligne.textContent = phrase; if (id) f.elements.namedItem(id)?.focus(); };
    if (!champ("date") || !champ("heure") || !(le.getTime() > Date.now())) return refus("date", T("erreurs.quand"));
    if (champ("lieu").length < 2) return refus("lieu", T("erreurs.secteur"));
    if (champ("precis").length < 2) return refus("precis", T("erreurs.lieu"));
    if (!n.id && !n.amis.size) return refus("", UI.texte("commune.refus.OUTING_GUESTS"));
    const p = { ...(n.id ? { id: n.id } : { guests: [...n.amis] }), sport: n.sport, area: champ("lieu"), place: champ("precis"), note: champ("note"), startsAt: le.toISOString(), minutes: n.minutes, pace: n.pace, seats: n.seats, ...(!n.id || n.routeTouchee ? { route: n.route } : {}) };
    const avant = new Set((lu.valeur() || []).map((s) => s.id)), { ok, valeur } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_outing_save_v1", { p }, j), { relire: false, social: true, dit: T(n.id ? "enregistree" : "envoyee") });
    if (!ok) return;
    lu.poser(valeur);
    C.fermer(f);
    const neuve = (valeur || []).find((s) => s.mine && !avant.has(s.id));
    if (neuve) C.aller("sortie", neuve.id); else C.dessiner();
  };

  /* ---------- Proposer une séance ---------- */
  const seanceDe = (p) => P("seance", { sport: minuscule(sport(p.sport)), jour: jourDit(p.day), duree: F().duration(p.minutes) });
  /** Ce qui attend ma réponse, puis ce qu'on vient d'accepter chez moi. */
  function propositionsHtml() {
    const liste = propose.valeur() || [], recues = liste.filter((p) => !p.mine && p.status === "pending"), acceptees = liste.filter((p) => p.mine && p.status === "accepted");
    return recues.map((p) => `<div class="cm-demande" data-proposition="${esc(p.id)}"><div class="lig">${portrait(G.visage(p.who))}<span class="c"><span class="t-ligne">${ecrire(P("recue", { nom: C.prenom(p.who.name) }))}</span><span class="t-secondaire">${ecrire(majuscule(seanceDe(p)))}</span></span></div><div class="duo">${bouton(P("accepter"), "so-accepter", { genre: "second", petit: true, attrs: { "data-id": p.id } })}${bouton(P("refuser"), "so-decliner", { genre: "second", petit: true, attrs: { "data-id": p.id } })}</div></div>`).join("")
      + acceptees.slice(0, 1).map((p) => `<div class="cm-liste">${UI.rangee({ visuel: portrait(G.visage(p.who)), titre: P("acceptee", { nom: C.prenom(p.who.name) }), detail: majuscule(seanceDe(p)) })}</div>`).join("");
  }
  const charger = (src) => new Promise((ok, non) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = non; document.head.append(s); });
  /** Écrire la séance dans le planning du compte. Les deux règles du planning sont demandées ici, la première fois. */
  async function auPlanning(p) {
    if (!root.TitanWeekPlan) await charger("/js/core/week-plan.js?v=4");
    if (!root.TitanPrevision) await charger("/js/core/prevision.js?v=1");
    const r = root.TitanPrevision.prevoir(root.state?.user?.schedule || {}, { jour: p.day, sport: p.sport, minutes: p.minutes }, { today: cle(Date.now()) });
    root.TitanData.saveSettings({ schedule: r.schedule });
  }
  gestes["so-accepter"] = async (b) => {
    const p = (propose.valeur() || []).find((x) => x.id === b.dataset.id), j = C.job();
    if (!p) return;
    const { ok, valeur } = await faire(b, (k) => rpc("titan_proposal_v1", { p_action: "accepted", p: { id: p.id } }, k), { relire: false, social: true });
    if (!ok) { if (navigator.onLine) await propose.demander(true); return; }
    propose.poser(valeur);
    try { await auPlanning(p); if (C.courant(j)) UI.message({ texte: P("posee", { seance: seanceDe(p) }) }); }
    catch { if (C.courant(j)) UI.message({ texte: P("nonPosee") }); }
    C.dessiner();
  };
  gestes["so-decliner"] = async (b) => { const { ok, valeur } = await faire(b, (j) => rpc("titan_proposal_v1", { p_action: "declined", p: { id: b.dataset.id } }, j), { relire: false }); if (ok) { propose.poser(valeur); C.dessiner(); } };
  let q = {};
  gestes["so-q-sport"] = (b) => choisirSport(b, (id) => { q.sport = id; redessiner(); });
  gestes["so-q-duree"] = (b) => { q.minutes = Number(b.dataset.id); redessiner(); };
  gestes["cv-proposer"] = (b) => {
    const qui = C.connue(b.dataset.qui);
    if (!qui) return;
    q = { to: qui.id, sport: root.SPORTS_CONFIG?.[b.dataset.sport] ? b.dataset.sport : siens("")[0] || "running", minutes: 60 };
    C.feuille({ titre: P("titre", { nom: C.prenom(qui.name) }), attrs: { "data-proposer": q.to }, html: () => (C.connue(q.to) ? `<form class="cm-forme" data-forme="so-seance" novalidate>${sportHtml(q.sport, "so-q-sport")}${UI.champ({ id: "so-q-jour", libelle: T("jour"), type: "date", taille: "texte", valeur: dans(1), attrs: { name: "jour", min: dans(0), max: dans(60) } })}${puces(T("duree"), durees(q.minutes), q.minutes, "so-q-duree")}${C.REFUS}${UI.bouton({ libelle: P("envoyer"), envoi: true })}<p class="t-secondaire">${ecrire(P("phrase", { nom: C.prenom(qui.name) }))}</p></form>` : null) });
  };
  formes["so-seance"] = async (f, champ) => {
    const jour = champ("jour");
    if (!jour || jour < dans(0)) { f.querySelector("[data-erreur]").textContent = UI.texte("commune.refus.PROPOSAL_INVALID"); return; }
    const { ok, valeur } = await faire(f.querySelector("[type=submit]"), (j) => rpc("titan_proposal_v1", { p_action: "send", p: { to: q.to, sport: q.sport, day: jour, minutes: q.minutes } }, j), { relire: false, social: true, dit: P("envoyee") });
    if (ok) { propose.poser(valeur); C.fermer(f); }
  };

  G.vues.sortie = { titre: ({ id }) => { const s = trouver(id); return s ? sport(s.sport) : T("une"); }, html: pageHtml, lire: (force) => lu.demander(force) };
  root.TitanSorties = {
    prochaineHtml, sectionHtml, propositionsHtml, dessin, environ, sport, visuel, siens, puces, tousLesSports, mesParcours, charger, candidates, seance, jourDit, majuscule, minuscule, quand,
    demander: (force) => Promise.all([lu.demander(force), propose.demander(force)]), oublier: () => { oublierPlan(); lu.oublier(); propose.oublier(); mesParcours.oublier(); n = {}; q = {}; },
    attend: () => aVenir().filter((s) => s.me === "invited" && s.left > 0).length + (propose.valeur() || []).filter((p) => !p.mine && p.status === "pending").length,
  };
})(window);
